import { documentFor } from "./print.js";
import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { check, allow } from "./auth.js";
import { name, id, money, crud, master, Product } from "./catalog.js";
import { Voucher, common, stockFields, post, average } from "./posting.js";

const Due = mongoose.model(
  "Due",
  new mongoose.Schema(
    {
      _id: mongoose.ObjectId,
      type: String,
      party: mongoose.ObjectId,
      remaining: Number,
      units: Number,
      cost: Number,
      parts: [
        {
          product: mongoose.ObjectId,
          units: Number,
          cost: Number,
          value: Number,
        },
      ],
    },
    { timestamps: true },
  ),
);
Due.schema.index(
  { createdAt: 1 },
  { partialFilterExpression: { remaining: { $gt: 0 } } },
);
Due.schema.index({ type: 1, party: 1, createdAt: 1 });
const details = {
  phone: name,
  address: z.string().max(400).default(""),
  name,
  active: z.boolean().default(true),
};
const accounts = ["Cash", "Bank", "JazzCash", "Easypaisa"];
const account = z.enum(accounts).default("Cash");
export const trade = Router();
// Serialize creation and consumption of credit for each party.
async function lockParty(party, sale, session) {
  const model = mongoose.model(sale ? "Customer" : "Supplier");
  const result = await model.updateOne(
    { _id: party, active: true },
    { $inc: { postingVersion: 1 } },
    { session, timestamps: false },
  );
  check(result.matchedCount, 409, "Inactive party");
}
async function applyAdvance(v, book, session) {
  if (!v.party) return 0;
  const sale = v.type === "sale";
  await lockParty(v.party, sale, session);
  const [credit] = await Voucher.aggregate([
    {
      $match: {
        party: v.party,
        type: { $in: [v.type, sale ? "collection" : "payment"] },
      },
    },
    {
      $group: {
        _id: null,
        paid: { $sum: "$advance" },
        used: { $sum: "$appliedAdvance" },
      },
    },
  ]).session(session);
  const applied = Math.min(
    v.total - v.paid,
    credit ? credit.paid - credit.used : 0,
  );
  if (sale) book("Customer advances", "Receivables", applied);
  else book("Payables", "Supplier advances", applied);
  return applied;
}
function registerTrade(sale) {
  const type = sale ? "sale" : "purchase";
  const ledger = sale ? "Receivables" : "Payables";
  const Party = master(
    sale ? "Customer" : "Supplier",
    {
      phone: String,
      address: String,
      postingVersion: { type: Number, select: false },
    },
    "phone",
  );
  const roles = ["Manager", "Accountant", ...(sale ? ["Salesperson"] : [])];
  crud(
    trade,
    sale ? "customers" : "suppliers",
    Party,
    z.object(details),
    roles,
    sale ? roles : [...roles, "Inventory Manager"],
  );
  trade.get(
    sale ? "/customers/ledger" : "/suppliers/ledger",
    allow(...roles),
    async (req, res) => {
      res.json(
        await Voucher.find({
          type: {
            $in: [
              type,
              type + " return",
              sale ? "collection" : "payment",
              ...(sale ? [] : ["processing", "processing payment"]),
            ],
          },
        })
          .select(
            "type party partyName total paid notes reference account createdAt allocations advance appliedAdvance",
          )
          .sort({ createdAt: -1 }),
      );
    },
  );
  const fields = {
    ...common,
    ...stockFields,
    party: id,
    paid: money,
    account,
    ...(sale ? {} : { rate: money.min(1) }),
  };
  trade.post(
    "/" + type + "s",
    allow(...roles),
    post(type, z.object(fields), async ({ v, input, move, book, session }) => {
      const party = await Party.findOne({ _id: v.party, active: true }).session(
        session,
      );
      check(party, 422, "Select an active party");
      const product = await Product.findById(v.product).session(session);
      check(product?.active, 422, "Product unavailable");
      v.partyName = party.name;
      v.item =
        product.sku +
        " " +
        product.name +
        " " +
        product.variant +
        " / " +
        product.unit;
      v.total = (sale ? product.price : input.rate) * input.quantity;
      check(v.total > 0 && v.paid <= v.total, 422, "Check rate and payment");
      v.cost = await move(sale ? -1 : 1, v.total);
      if (sale) {
        book(ledger, "Sales", v.total);
        book("Cost of sales", "Inventory", v.cost);
        book(input.account, ledger, v.paid);
      } else {
        book("Inventory", ledger, v.total);
        book(ledger, input.account, v.paid);
      }
      v.appliedAdvance = await applyAdvance(v, book, session);
      await Due.create(
        [
          {
            _id: v._id,
            createdAt: v.createdAt,
            type,
            party: v.party,
            remaining: v.total - v.paid - v.appliedAdvance,
            units: v.quantity,
            cost: v.cost,
          },
        ],
        { session },
      );
    }),
  );

  trade.post(
    sale ? "/collections/allocate" : "/payments/allocate",
    allow(...roles),
    post(
      sale ? "collection" : "payment",
      z.object({ ...common, party: id, paid: money.min(1), account }),
      async ({ v, book, session }) => {
        check(
          await Party.exists({ _id: v.party, active: true }).session(session),
          422,
          "Choose an active party",
        );
        await lockParty(v.party, sale, session);
        let left = v.paid;
        for (const due of await Due.find({
          type,
          party: v.party,
          remaining: { $gt: 0 },
        })
          .sort({ createdAt: 1, _id: 1 })
          .session(session)) {
          const applied = Math.min(due.remaining, left);
          due.remaining -= applied;
          left -= applied;
          await due.save({ session });
          v.allocations.push({ invoice: due._id, amount: applied });
          if (!left) break;
        }
        v.advance = left;
        if (sale) {
          book(v.account, ledger, v.paid - left);
          book(v.account, "Customer advances", left);
        } else {
          book(ledger, v.account, v.paid - left);
          book("Supplier advances", v.account, left);
        }
      },
    ),
  );
  const reference = { ...common, reference: id, account };
  trade.post(
    sale ? "/collections" : "/payments",
    allow(...roles),
    post(
      sale ? "collection" : "payment",
      z.object({ ...reference, paid: money.min(1) }),
      async ({ input, v, book, session }) => {
        const due = await Due.findOneAndUpdate(
          { _id: input.reference, type, remaining: { $gte: v.paid } },
          { $inc: { remaining: -v.paid } },
          { session },
        );
        check(
          due,
          409,
          "Invalid invoice or amount exceeds outstanding balance",
        );
        v.party = due.party;
        if (sale) book(input.account, ledger, v.paid);
        else book(ledger, input.account, v.paid);
      },
    ),
  );
  trade.post(
    "/" + type + "-returns",
    allow("Manager", "Accountant"),
    post(
      type + " return",
      z.object({
        ...reference,
        product: id.optional(),
        quantity: stockFields.quantity,
      }),
      async ({ input, v, move, book, session }) => {
        const due = await Due.findOne({ _id: v.reference, type }).session(
          session,
        );
        check(due && due.units >= v.quantity, 409, "Invalid return quantity");
        const original = await Voucher.findById(v.reference).session(session);
        v.party = original.party;
        const part = due.parts?.length
          ? due.parts.find((p) => String(p.product) === input.product)
          : null;
        check(
          !due.parts?.length || part?.units >= v.quantity,
          409,
          "Select a valid return line",
        );
        v.product = input.product = part?.product || original.product;
        v.warehouse = input.warehouse = original.warehouse;
        v.total = part
          ? average(part.value, part.units, v.quantity)
          : (original.total / original.quantity) * v.quantity;
        v.paid = Math.max(0, v.total - due.remaining);
        const cost = part
          ? average(part.cost, part.units, v.quantity)
          : average(due.cost, due.units, v.quantity);
        if (part) {
          part.cost -= cost;
          part.units -= v.quantity;
          part.value -= v.total;
        }
        due.cost -= cost;
        due.units -= v.quantity;
        due.remaining = Math.max(0, due.remaining - v.total);
        await due.save({ session });
        v.cost = await move(sale ? 1 : -1, cost);
        if (sale) {
          book("Sales", ledger, v.total);
          book("Inventory", "Cost of sales", v.cost);
          book(ledger, input.account, v.paid);
        } else {
          book(ledger, "Inventory", v.total);
          if (v.total > v.cost)
            book("Inventory", "Purchase variance", v.total - v.cost);
          else book("Purchase variance", "Inventory", v.cost - v.total);
          book(input.account, ledger, v.paid);
        }
      },
    ),
  );
  trade.get("/" + type + "s", allow(...roles), async (req, res) => {
    const rows = await Due.find({ type })
      .sort({ createdAt: -1 })

      .lean();
    const invoices = await Voucher.find({
      _id: { $in: rows.map((r) => r._id) },
    })
      .select(
        "total product quantity notes paid partyName item account items discount appliedAdvance",
      )
      .lean();
    const byId = new Map(invoices.map((i) => [String(i._id), i]));
    res.json(
      rows.map((row) => ({
        ...byId.get(String(row._id)),
        ...row,
        cost: undefined,
        parts: row.parts?.map(({ product, units }) => ({ product, units })),
      })),
    );
  });
}
registerTrade(false);

registerTrade(true);
trade.get(
  "/sales/:id/pdf",
  allow("Manager", "Accountant", "Salesperson"),
  documentFor(),
);
trade.get(
  "/receipts/:id/pdf",
  allow("Manager", "Accountant", "Salesperson"),
  documentFor(true),
);

trade.post(
  "/sales/basket",
  allow("Manager", "Accountant", "Salesperson"),
  post(
    "sale",
    z.object({
      ...common,
      warehouse: id,
      party: id.optional(),
      quotation: id.optional(),
      paid: money,
      account,
      discount: money.default(0),
      items: z
        .array(z.object({ product: id, quantity: stockFields.quantity }))
        .min(1)
        .max(40),
    }),
    async ({ v, input, move, book, session, user }) => {
      check(
        !input.discount || ["Super Admin", "Manager"].includes(user.role),
        403,
        "Manager approval required",
      );
      check(
        new Set(input.items.map((l) => l.product)).size === input.items.length,
        422,
        "Combine duplicate products",
      );
      if (input.party) {
        const party = await mongoose
          .model("Customer")
          .findOne({ _id: input.party, active: true })
          .session(session);
        check(party, 422, "Invalid customer");
        v.partyName = party.name;
      } else v.partyName = "Walk-in";
      let subtotal = 0;
      v.items = [];
      v.cost = 0;
      v.quantity = 0;
      const parts = [];
      for (const line of input.items) {
        const item = await Product.findById(line.product).session(session);
        check(item?.active && item.price > 0, 422, "Product unavailable");
        const value = item.price * line.quantity;
        subtotal += value;
        check(Number.isSafeInteger(subtotal), 422, "Total exceeds limit");
        const cost = await move(-1, 0, { ...line, warehouse: v.warehouse });
        v.cost += cost;
        v.quantity += line.quantity;
        v.items.push({
          ...line,
          label:
            item.sku + " " + item.name + " " + item.variant + " / " + item.unit,
          subtotal: value,
        });
        parts.push({ product: item.id, units: line.quantity, cost, value });
      }
      v.total = subtotal - input.discount;
      check(
        v.total > 0 && v.paid <= v.total && (input.party || v.paid === v.total),
        422,
        "Check payment. Walk-in sales must be paid in full.",
      );
      let discount = input.discount;
      for (const part of parts) {
        const share = average(discount, subtotal, part.value);
        subtotal -= part.value;
        part.value -= share;
        discount -= share;
      }
      if (input.quotation)
        check(
          await mongoose.model("Inquiry").findOneAndUpdate(
            {
              _id: input.quotation,
              status: "Approved",
              invoice: null,
              quote: v.total,
            },
            { invoice: v._id, status: "Completed" },
            { session },
          ),
          409,
          "Approved quote must match total and be unused",
        );
      book("Receivables", "Sales", v.total);
      book("Cost of sales", "Inventory", v.cost);
      book(v.account, "Receivables", v.paid);
      v.appliedAdvance = await applyAdvance(v, book, session);
      await Due.create(
        [
          {
            _id: v._id,
            createdAt: v.createdAt,
            type: "sale",
            party: v.party,
            remaining: v.total - v.paid - v.appliedAdvance,
            units: v.quantity,
            cost: v.cost,
            parts,
          },
        ],
        { session },
      );
    },
  ),
);
