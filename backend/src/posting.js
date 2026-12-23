import mongoose from "mongoose";
import { z } from "zod";
import { Audit, check } from "./auth.js";
import {
  Stock,
  Movement,
  Warehouse,
  Product,
  id,
  money,
  name,
} from "./catalog.js";
export const Voucher = mongoose.model(
  "Voucher",
  new mongoose.Schema(
    {
      items: [
        {
          product: mongoose.ObjectId,
          quantity: Number,
          label: String,
          subtotal: Number,
        },
      ],
      postedAt: { type: Date, default: Date.now },
      service: String,
      invoicePrefix: String,
      discount: Number,
      advance: Number,
      appliedAdvance: Number,
      allocations: [{ invoice: mongoose.ObjectId, amount: Number }],
      partyName: String,
      item: String,
      account: String,
      key: { type: String, unique: true },
      actor: mongoose.ObjectId,
      type: String,
      party: mongoose.ObjectId,
      reference: mongoose.ObjectId,
      product: mongoose.ObjectId,
      warehouse: mongoose.ObjectId,
      quantity: Number,
      total: Number,
      paid: Number,
      cost: Number,
      notes: String,
      lines: [{ account: String, debit: Number, credit: Number }],
    },
    { timestamps: true },
  ),
);
Voucher.schema.index({ createdAt: -1 });
Voucher.schema.index({ party: 1, createdAt: 1 });
Voucher.schema.index({ reference: 1, type: 1 });
export const stockFields = {
  product: id,
  warehouse: id,
  quantity: z.number().int().min(1).max(1000000),
};
export const localDay = (d) =>
  new Date(d).toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" });
export const common = {
  date: z.iso.date().optional(),
  key: z.uuid(),
  notes: name,
};
export function amount(n) {
  check(Number.isSafeInteger(n) && n >= 0, 422, "Invalid amount");
  return n;
}
export function average(value, count, qty) {
  check(count >= qty && qty > 0, 409, "Insufficient stock");
  return Number(
    (BigInt(value) * BigInt(qty) + BigInt(Math.floor(count / 2))) /
      BigInt(count),
  );
}
export function balance(lines) {
  const sum = lines.reduce(
    (n, line) => n + BigInt(amount(line.debit)) - BigInt(amount(line.credit)),
    0n,
  );
  check(sum === 0n, 422, "Journal imbalance");
}
export function post(type, schema, work) {
  return async (req, res) => {
    const input = schema.strict().parse(req.body);
    const voucher = await mongoose.connection.transaction(async (session) => {
      const today = localDay(Date.now());
      const historical = input.date && input.date !== today;
      check(
        !historical || ["Super Admin", "Accountant"].includes(req.user.role),
        403,
        "Only accountants and administrators can backdate",
      );
      check(
        !historical || (input.date < today && input.date >= "2000-01-01"),
        422,
        "Invalid business date",
      );
      const createdAt = historical
        ? new Date(input.date + "T12:00:00+05:00")
        : new Date();
      const config = await mongoose
        .model("Settings")
        .findById("shop")
        .session(session);
      for (const method of [input.account, input.to].filter(Boolean))
        check(
          !config?.methods?.length || config.methods.includes(method),
          422,
          "Payment method disabled",
        );
      const v = new Voucher({
        ...input,
        createdAt,
        type,
        actor: req.user.id,
        invoicePrefix: config?.prefix || "INV",
      });
      const later = {
        createdAt: {
          $gte:
            new Date(localDay(createdAt) + "T00:00:00+05:00").getTime() +
            86400000,
        },
      };
      if (input.reference)
        check(
          !(await Voucher.exists({ _id: input.reference, ...later }).session(
            session,
          )),
          409,
          "Cannot post before the original transaction",
        );

      check(
        !(await Voucher.exists({ key: input.key }).session(session)),
        409,
        "Already posted",
      );
      function book(debit, credit, n) {
        if (amount(n))
          v.lines.push(
            { account: debit, debit: n, credit: 0 },
            { account: credit, debit: 0, credit: n },
          );
      }
      async function move(sign, incoming, source = input) {
        const { product, warehouse, quantity } = source;
        const item = await Product.findOne({
          _id: product,
          active: true,
        }).session(session);
        check(
          item &&
            (await Warehouse.exists({ _id: warehouse, active: true }).session(
              session,
            )),
          422,
          "Inactive stock location or product",
        );
        const stock =
          (await Stock.findOne({ product, warehouse }).session(session)) ||
          new Stock({ product, warehouse });
        if (historical)
          check(
            !(await Movement.exists({ product, warehouse, ...later }).session(
              session,
            )),
            409,
            "Later stock movements exist. Enter transactions in date order.",
          );
        const before = stock.quantity;
        const cost =
          sign > 0 ? amount(incoming) : average(stock.value, before, quantity);
        stock.quantity = amount(before + sign * quantity);
        stock.value = amount(stock.value + sign * cost);
        await stock.save({ session });
        await Movement.create(
          [
            {
              actor: req.user.id,
              createdAt,
              reference: v.id,
              type,
              product,
              warehouse,
              unit: item.unit,
              before,
              after: stock.quantity,
              delta: sign * quantity,
              value: sign * cost,
              notes: input.notes,
            },
          ],
          { session },
        );
        return cost;
      }
      await work({ v, input, session, move, book, user: req.user });
      if (historical && v.party)
        check(
          !(await Voucher.exists({ party: v.party, ...later }).session(
            session,
          )),
          409,
          "Later party transactions exist. Enter in date order.",
        );
      if (historical && v.lines.some((l) => l.account === "Cash"))
        check(
          !(await Voucher.exists({ type: "opening cash", ...later }).session(
            session,
          )),
          409,
          "Cash activity cannot precede opening cash",
        );
      balance(v.lines);
      await v.save({ session });
      await Audit.create([{ actor: req.user.id, action: type, target: v.id }], {
        session,
      });
      return v;
    });
    res.status(201).json(voucher);
  };
}
export const adjustment = post(
  "adjustment",
  z.object({
    ...common,
    ...stockFields,
    add: z.boolean(),
    opening: z.boolean().default(false),
    rate: money,
  }),
  async ({ v, input, book, move, session }) => {
    if (input.opening)
      check(
        input.add &&
          !(await Stock.exists({
            product: input.product,
            warehouse: input.warehouse,
          }).session(session)),
        409,
        "Opening stock requires a new location balance",
      );
    v.cost = await move(input.add ? 1 : -1, input.rate * input.quantity);
    if (input.add)
      book(
        "Inventory",
        input.opening ? "Opening equity" : "Stock variance",
        v.cost,
      );
    else book("Stock variance", "Inventory", v.cost);
  },
);
