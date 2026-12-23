import mongoose from "mongoose";
import { Product, Stock } from "./catalog.js";
import { Router } from "express";
import { z } from "zod";
import { allow, check } from "./auth.js";
import { money, name } from "./catalog.js";
import { common, post, Voucher } from "./posting.js";
export const finance = Router();
const authorized = allow("Manager", "Accountant");
const account = z.enum(["Cash", "Bank", "JazzCash", "Easypaisa"]);
const payment = { ...common, account, paid: money.min(1) };
finance.post(
  "/opening-cash",
  allow(),
  post(
    "opening cash",
    z.object({ ...common, paid: money.min(1) }),
    async ({ v, book, session }) => {
      check(
        !(await Voucher.exists({
          "lines.account": "Cash",
          createdAt: { $lt: v.createdAt },
        }).session(session)),
        409,
        "Opening cash must precede cash activity",
      );
      v.key = "opening-cash";
      v.account = "Cash";
      book("Cash", "Opening equity", v.paid);
    },
  ),
);
finance.post(
  "/expenses",
  authorized,
  post(
    "expense",
    z.object({ ...payment, category: name }),
    async ({ input, book }) => {
      book("Expense / " + input.category, input.account, input.paid);
    },
  ),
);
finance.post(
  "/transfers",
  authorized,
  post(
    "transfer",
    z.object({ ...payment, to: account }),
    async ({ input, book }) => {
      check(input.to !== input.account, 422, "Select different accounts");
      book(input.to, input.account, input.paid);
    },
  ),
);
// Journals are append-only. Revalidate against the primary on each read,
// including writes by other workers. Never reuse filtered aggregates.
let latest;
async function journalSummary() {
  const count = await Voucher.countDocuments({}).hint("_id_").read("primary");
  if (latest?.count === count && latest.expires > Date.now())
    return latest.result;
  const entry = {
    count,
    expires: Date.now() + 30000,
    result: Promise.all([calculate({}), dailyTrading()]),
  };
  latest = entry;
  try {
    return await entry.result;
  } catch (error) {
    if (latest === entry) latest = undefined;
    throw error;
  }
}
export async function report(match = {}) {
  return Object.keys(match).length
    ? calculate(match)
    : (await journalSummary())[0];
}
async function calculate(match) {
  const rows = await Voucher.aggregate([
    { $match: match },
    { $unwind: "$lines" },
    {
      $group: {
        _id: "$lines.account",
        debit: { $sum: "$lines.debit" },
        credit: { $sum: "$lines.credit" },
      },
    },
    { $sort: { _id: 1 } },
  ]);
  const balance = (key) =>
    rows
      .filter((r) => r._id.startsWith(key))
      .reduce((n, r) => n + r.debit - r.credit, 0);
  const revenue = -balance("Sales"),
    gross = revenue - balance("Cost of sales"),
    expenses = balance("Expense / ");
  return {
    rows,
    revenue,
    gross,
    expenses,
    profit:
      gross -
      expenses -
      balance("Purchase variance") -
      balance("Stock variance"),
  };
}
finance.get("/reports", authorized, async (req, res) =>
  res.json(await report()),
);
finance.get("/expenses", authorized, async (req, res) =>
  res.json(
    await Voucher.find({ "lines.account": { $regex: "^Expense / " } }).sort({
      createdAt: -1,
    }),
  ),
);
finance.get("/cashbook", authorized, async (req, res) =>
  res.json(
    await Voucher.find({ "lines.account": "Cash" }).sort({ createdAt: -1 }),
  ),
);
finance.get("/reports/:format", authorized, async (req, res) => {
  const { rows } = await report();
  const unit =
    (await mongoose.model("Settings").findById("shop"))?.currency || "PKR";
  const columns = ["Account", "Debit (" + unit + ")", "Credit (" + unit + ")"];
  if (req.params.format === "xlsx") {
    const { default: Excel } = await import("exceljs");
    const book = new Excel.Workbook();
    const sheet = book.addWorksheet("Trial balance");
    sheet.addRow(columns);
    sheet.columns.forEach((c) => {
      c.width = 32;
    });
    for (const row of rows)
      sheet.addRow([row._id, row.debit / 100, row.credit / 100]);
    res.attachment("trial-balance.xlsx").send(await book.xlsx.writeBuffer());
    return;
  }
  check(req.params.format === "pdf", 404, "Unknown format");
  const { default: PDF } = await import("pdfkit");
  const doc = new PDF();
  res.type("application/pdf");
  doc.pipe(res);
  doc
    .fontSize(18)
    .text("Almadina Tarpal House")
    .moveDown()
    .text("Trial balance")
    .moveDown();
  doc.fontSize(11).text(columns.join("   |   ")).moveDown();
  for (const row of rows)
    doc.text(
      [
        row._id,
        (row.debit / 100).toFixed(2),
        (row.credit / 100).toFixed(2),
      ].join("   |   "),
    );
  doc.end();
});

function dailyTrading() {
  return Voucher.aggregate([
    {
      $match: {
        type: { $in: ["sale", "sale return", "purchase", "purchase return"] },
      },
    },
    {
      $group: {
        _id: {
          $dateToString: {
            date: "$createdAt",
            timezone: "Asia/Karachi",
            format: "%Y-%m-%d",
          },
        },
        Sales: {
          $sum: {
            $switch: {
              branches: [
                { case: { $eq: ["$type", "sale"] }, then: "$total" },
                {
                  case: { $eq: ["$type", "sale return"] },
                  then: { $multiply: [-1, "$total"] },
                },
              ],
              default: 0,
            },
          },
        },
        Purchases: {
          $sum: {
            $switch: {
              branches: [
                { case: { $eq: ["$type", "purchase"] }, then: "$total" },
                {
                  case: { $eq: ["$type", "purchase return"] },
                  then: { $multiply: [-1, "$total"] },
                },
              ],
              default: 0,
            },
          },
        },
      },
    },
    { $sort: { _id: -1 } },
    { $limit: 14 },
    { $sort: { _id: 1 } },
    {
      $project: {
        Sales: { $divide: ["$Sales", 100] },
        Purchases: { $divide: ["$Purchases", 100] },
      },
    },
  ]);
}
finance.get("/dashboard", authorized, async (req, res) => {
  const recentQuery = Voucher.find()
    .select("type notes paid total cost")
    .sort({ createdAt: -1 })
    .limit(8)
    .lean();
  const lowQuery = Product.aggregate([
    { $match: { active: true } },
    {
      $lookup: {
        from: Stock.collection.name,
        localField: "_id",
        foreignField: "product",
        as: "bins",
      },
    },
    {
      $project: {
        name: 1,
        sku: 1,
        threshold: 1,
        unit: 1,
        available: { $sum: "$bins.quantity" },
      },
    },
    { $match: { $expr: { $lte: ["$available", "$threshold"] } } },
    { $sort: { available: 1 } },
    { $limit: 5 },
  ]);
  const reminderQuery = mongoose.model("Due").aggregate([
    { $match: { remaining: { $gt: 0 } } },
    { $sort: { createdAt: 1 } },
    { $limit: 5 },
    {
      $lookup: {
        from: Voucher.collection.name,
        localField: "_id",
        foreignField: "_id",
        as: "bill",
      },
    },
    {
      $project: {
        remaining: 1,
        type: 1,
        party: 1,
        name: { $first: "$bill.partyName" },
      },
    },
  ]);
  const [[totals, daily], recent, low, reminders] = await Promise.all([
    journalSummary(),
    recentQuery,
    lowQuery,
    reminderQuery,
  ]);
  res.json({ ...totals, daily, recent, low, reminders });
});
