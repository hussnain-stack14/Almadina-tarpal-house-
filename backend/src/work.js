import { rateLimit } from "express-rate-limit";
import mongoose from "mongoose";
import { Router } from "express";
import { z } from "zod";
import { check, allow } from "./auth.js";
import { id, money, name } from "./catalog.js";
import { post, common, stockFields, average, amount } from "./posting.js";
export const work = Router();
const Job = mongoose.model(
  "Job",
  new mongoose.Schema(
    {
      _id: mongoose.ObjectId,
      party: mongoose.ObjectId,
      product: mongoose.ObjectId,
      warehouse: mongoose.ObjectId,
      billingVersion: Number,
      sent: Number,
      expected: String,
      pending: Number,
      waste: Number,
      value: Number,
      notes: String,
    },
    { timestamps: true },
  ),
);
const ops = allow("Manager", "Inventory Manager");
work.post(
  "/job-work",
  ops,
  post(
    "dispatch",
    z.object({
      ...stockFields,
      ...common,
      expected: z.iso.date().optional(),
      party: id,
    }),
    async ({ v, input, move, book, session }) => {
      check(
        !input.expected ||
          input.expected >=
            (input.date ||
              new Date().toLocaleDateString("en-CA", {
                timeZone: "Asia/Karachi",
              })),
        422,
        "Check expected return date",
      );
      v.expected = input.expected;
      check(
        await mongoose
          .model("Supplier")
          .exists({ _id: v.party, active: true })
          .session(session),
        422,
        "Invalid supplier",
      );
      v.cost = await move(-1);
      book("External material", "Inventory", v.cost);
      await Job.create(
        [
          {
            _id: v._id,
            createdAt: v.createdAt,
            expected: v.expected,
            product: v.product,
            warehouse: v.warehouse,
            party: v.party,
            sent: v.quantity,
            pending: v.quantity,
            waste: 0,
            value: v.cost,
            notes: v.notes,
          },
        ],
        { session },
      );
    },
  ),
);
work.get(
  "/job-work",
  allow("Manager", "Inventory Manager", "Accountant"),
  async (req, res) =>
    res.json(
      await Job.aggregate([
        { $sort: { updatedAt: -1 } },
        {
          $lookup: {
            from: "vouchers",
            localField: "_id",
            foreignField: "reference",
            pipeline: [
              {
                $match: { type: { $in: ["processing", "processing payment"] } },
              },
              {
                $project: {
                  total: 1,
                  paid: 1,
                  service: 1,
                  createdAt: 1,
                  notes: 1,
                  account: 1,
                },
              },
            ],
            as: "charges",
          },
        },
        ...(req.user.role === "Inventory Manager"
          ? [{ $unset: "charges" }]
          : []),
      ]),
    ),
);
work.post(
  "/job-work/receive",
  ops,
  post(
    "material return",
    z.object({ ...common, reference: id, quantity: money, waste: money }),
    async ({ input, v, move, book, session }) => {
      const job = await Job.findById(v.reference).session(session);
      const used = input.quantity + input.waste;
      check(
        job && used > 0 && used <= job.pending,
        409,
        "Check pending quantity",
      );
      v.party = job.party;
      input.product = v.product = job.product;
      input.warehouse = v.warehouse = job.warehouse;
      const value = average(job.value, job.pending, used);
      const loss = input.waste ? average(value, used, input.waste) : 0;
      job.value -= value;
      job.pending -= used;
      job.waste += input.waste;
      await job.save({ session });
      if (input.quantity) v.cost = await move(1, value - loss);
      book("Inventory", "External material", value - loss);
      book("Expense / Wastage", "External material", loss);
    },
  ),
);
const dimension = z.number().int().positive().max(1000000);
const spec = z.object({
  length: dimension,
  width: dimension,
  quantity: dimension,
  unit: z.enum(["cm", "in"]),
  rate: money,
  charges: money,
  discount: money,
  tax: money,
});
export function measure(data) {
  const { length, width, quantity, unit, rate, charges, discount, tax } =
    spec.parse(data);
  const factor = unit === "cm" ? 100n : 254n;
  const area =
    BigInt(length) * BigInt(width) * BigInt(quantity) * factor * factor;
  const material = amount(
    Number((area * BigInt(rate) + 50000000n) / 100000000n),
  );
  check(discount <= material + charges, 422, "Discount exceeds subtotal");
  return {
    squareMeters: Number(area) / 100000000,
    material,
    total: amount(material + charges - discount + tax),
  };
}
work.post("/quotations/price", allow("Manager", "Salesperson"), (req, res) =>
  res.json(measure(req.body)),
);
const states = [
  "Inquiry",
  "Measured",
  "Quoted",
  "Approved",
  "Processing",
  "Inspection",
  "Ready",
  "Delivered",
  "Completed",
  "Rejected",
];
const Inquiry = mongoose.model(
  "Inquiry",
  new mongoose.Schema(
    {
      name: String,
      phone: String,
      notes: String,
      status: { type: String, enum: states, default: "Inquiry" },
      invoice: mongoose.ObjectId,
      quote: Number,
    },
    { timestamps: true },
  ),
);
work.post(
  "/public/quotations",
  rateLimit({
    windowMs: 600000,
    limit: 10,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: "Too many inquiries. Please try again later." },
  }),
  async (req, res) => {
    const data = z
      .object({ name, phone: name, notes: z.string().trim().min(1).max(1500) })
      .strict()
      .parse(req.body);
    const row = await Inquiry.create(data);
    res.status(201).json({ reference: row.id });
  },
);
const sales = allow("Manager", "Salesperson");
work.get("/quotations", sales, async (req, res) =>
  res.json(await Inquiry.find().sort({ createdAt: -1 }).limit(100)),
);
work.patch("/quotations/:id", sales, async (req, res) => {
  const { status, pricing } = z
    .object({ status: z.enum(states), pricing: spec.optional() })
    .parse(req.body);
  const changes = { status };
  if (pricing) changes.quote = measure(pricing).total;
  const row = await Inquiry.findOneAndUpdate(
    { _id: id.parse(req.params.id), invoice: null },
    changes,
    { returnDocument: "after" },
  );
  check(row, 404, "Unknown inquiry");
  res.json(row);
});

for (const charge of [true, false]) {
  work.post(
    charge ? "/job-work/charges" : "/job-work/payments",
    allow("Manager", "Accountant"),
    post(
      charge ? "processing" : "processing payment",
      z.object({
        ...common,
        reference: id,
        ...(charge
          ? {
              service: z.enum(["Processing", "Cutting", "Stitching", "Labor"]),
              total: money.min(1),
            }
          : {
              paid: money.min(1),
              account: z.enum(["Cash", "Bank", "JazzCash", "Easypaisa"]),
            }),
      }),
      async ({ v, book, session }) => {
        const job = await Job.findOneAndUpdate(
          { _id: v.reference },
          { $inc: { billingVersion: 1 } },
          { session, returnDocument: "after" },
        );
        check(job, 404, "Dispatch not found");
        v.party = job.party;
        if (charge) book("Expense / " + v.service, "Payables", v.total);
        else {
          const rows = await mongoose
            .model("Voucher")
            .find({
              reference: job._id,
              type: { $in: ["processing", "processing payment"] },
            })
            .session(session);
          const remaining = rows.reduce(
            (n, r) => n + (r.total || 0) - (r.paid || 0),
            0,
          );
          check(v.paid <= remaining, 409, "Payment exceeds processing balance");
          book("Payables", v.account, v.paid);
        }
      },
    ),
  );
}
