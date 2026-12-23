import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { allow, check } from "./auth.js";
import { id, Stock, Product, Warehouse } from "./catalog.js";
import { Voucher, localDay } from "./posting.js";
import { report } from "./finance.js";
export const exportsRouter = Router();
const sum = (rows, f) => rows.reduce((n, x) => n + f(x), 0);
const cash = (v) =>
  sum(
    v.lines.filter((l) => l.account === "Cash"),
    (l) => l.debit - l.credit,
  );
const signed = (v, n) => (v.type.endsWith("return") ? -n : n);
async function generate(kind, query) {
  const { party, from, to } = z
    .object({
      party: id.optional(),
      from: z.iso.date().optional(),
      to: z.iso.date().optional(),
    })
    .parse(query);
  check(!from || !to || from <= to, 422, "Check date range");
  const range = {};
  if (from) range.$gte = new Date(from + "T00:00:00+05:00");
  if (to) range.$lte = new Date(to + "T23:59:59.999+05:00");
  const match = from || to ? { createdAt: range } : {};
  if (kind === "inventory") {
    check(!from && !to, 422, "Inventory shows the current position");
    const products = await Product.find().lean(),
      warehouses = await Warehouse.find().lean(),
      stock = await Stock.find().lean();
    const names = new Map(warehouses.map((w) => [String(w._id), w.name]));
    return {
      columns: ["SKU", "Product", "Location", "Unit", "On hand", "Value"],
      rows: products.flatMap((p) => {
        const bins = stock.filter((s) => s.product.equals(p._id));
        return (bins.length ? bins : [{ quantity: 0, value: 0 }]).map((x) => [
          p.sku,
          p.name,
          names.get(String(x.warehouse)) || "Unassigned",
          p.unit,
          x.quantity,
          x.value / 100,
        ]);
      }),
      summary: "Stock value " + (sum(stock, (x) => x.value) / 100).toFixed(2),
    };
  }
  if (kind === "profit") {
    const r = await report(match);
    return {
      columns: ["Measure", "Amount"],
      rows: [
        ["Net sales", r.revenue],
        ["Cost of goods sold", r.revenue - r.gross],
        ["Gross profit", r.gross],
        ["Expenses", r.expenses],
        ["Net variance expense", r.gross - r.expenses - r.profit],
        ["Net profit", r.profit],
      ].map(([k, v]) => [k, v / 100]),
    };
  }
  const customer = kind === "customers",
    statement = customer || kind === "suppliers";
  const account = customer ? "Receivables" : "Payables";
  const load = (filter) =>
    Voucher.find(filter).sort({ createdAt: 1, _id: 1 }).lean();
  if (statement || kind === "cashbook") {
    let filter = { "lines.account": "Cash" },
      label = "Cashbook";
    if (statement) {
      const person = await mongoose
        .model(customer ? "Customer" : "Supplier")
        .findById(id.parse(party));
      check(person, 404, "Party not found");
      label = person.name + " · " + person.phone;
      filter = {
        party,
        type: {
          $in: customer
            ? ["sale", "sale return", "collection"]
            : [
                "purchase",
                "purchase return",
                "payment",
                "processing",
                "processing payment",
              ],
        },
      };
    }
    const balance = (v) =>
      statement
        ? sum(v.lines, (l) =>
            [
              account,
              customer ? "Customer advances" : "Supplier advances",
            ].includes(l.account)
              ? (l.debit - l.credit) * (customer ? 1 : -1)
              : 0,
          )
        : cash(v);
    const prior = from
      ? await load({ ...filter, createdAt: { $lt: range.$gte } })
      : [];
    let opening = sum(prior, balance);
    const activity = await load({ ...filter, ...match });
    opening += sum(
      activity.filter((v) => v.type === "opening cash"),
      balance,
    );
    const credit = statement
      ? sum(
          [...prior, ...activity],
          (v) => (v.advance || 0) - (v.appliedAdvance || 0),
        )
      : 0;
    let running = opening;
    const rows = activity
      .filter((v) => v.type !== "opening cash")
      .map((v) => {
        const delta = balance(v);
        running += delta;
        return [
          localDay(v.createdAt),
          v._id.toString(),
          v.type,
          v.notes,
          Math.max(0, delta) / 100,
          Math.max(0, -delta) / 100,
          running / 100,
        ];
      });
    return {
      columns: [
        "Date",
        "Reference",
        "Activity",
        "Notes",
        statement ? "Increase" : "Received",
        statement ? "Decrease" : "Paid",
        statement ? "Net balance" : "Balance",
      ],
      rows,
      summary:
        label +
        " | Opening " +
        (opening / 100).toFixed(2) +
        " | Closing " +
        (running / 100).toFixed(2) +
        (statement
          ? " | Due " +
            ((running + credit) / 100).toFixed(2) +
            " | Advance " +
            (credit / 100).toFixed(2)
          : ""),
    };
  }
  if (kind === "expenses") {
    const docs = await load({ ...match, "lines.account": /^Expense \/ / });
    const rows = docs.flatMap((v) =>
      v.lines
        .filter((l) => l.account.startsWith("Expense / "))
        .map((l) => [
          localDay(v.createdAt),
          v._id.toString(),
          l.account.slice(10),
          v.account || v.type,
          v.notes,
          (l.debit - l.credit) / 100,
        ]),
    );
    return {
      columns: ["Date", "Reference", "Category", "Source", "Notes", "Amount"],
      rows,
      summary: "Expenses " + sum(rows, (r) => r[5]).toFixed(2),
    };
  }
  const type = kind === "sales" ? "sale" : "purchase";
  const docs = await load({
    ...match,
    type: { $in: [type, type + " return"] },
  });
  const rows = docs.map((v) => [
    localDay(v.createdAt),
    v._id.toString(),
    v.type,
    v.partyName || v.party?.toString() || "Walk-in",
    v.items?.length
      ? v.items.map((i) => i.label + " x " + i.quantity).join(", ")
      : (v.item || String(v.product)) + " x " + v.quantity,
    signed(v, v.total) / 100,
    signed(v, v.paid) / 100,
  ]);
  return {
    columns: [
      "Date",
      "Reference",
      "Activity",
      "Party",
      "Items",
      "Total",
      "Paid at issue",
    ],
    rows,
    summary:
      "Net total " + (sum(docs, (v) => signed(v, v.total)) / 100).toFixed(2),
  };
}
exportsRouter.get(
  "/exports/:kind/:format",
  allow("Manager", "Accountant", "Salesperson", "Inventory Manager"),
  async (req, res) => {
    const kind = z
      .enum([
        "sales",
        "purchases",
        "customers",
        "suppliers",
        "inventory",
        "cashbook",
        "expenses",
        "profit",
      ])
      .parse(req.params.kind);
    const format = z.enum(["pdf", "xlsx"]).parse(req.params.format);
    const restricted = {
      Salesperson: ["customers", "sales"],
      "Inventory Manager": ["inventory"],
    };
    check(
      !restricted[req.user.role] || restricted[req.user.role].includes(kind),
      403,
      "Access denied",
    );
    const { columns, rows, summary } = await generate(kind, req.query);
    const cfg = await mongoose.model("Settings").findById("shop");
    const title = [
      cfg?.business || "Almadina Tarpal House",
      kind.toUpperCase(),
      cfg?.currency || "PKR",
      req.query.from,
      req.query.to,
    ]
      .filter(Boolean)
      .join(" | ");

    if (format === "xlsx") {
      res.attachment(kind + ".xlsx");
      const { default: Excel } = await import("exceljs");
      const book = new Excel.Workbook(),
        sheet = book.addWorksheet(kind);
      sheet.addRow([title]);
      sheet.addRow([summary || ""]);
      sheet.mergeCells(1, 1, 1, columns.length);
      sheet.mergeCells(2, 1, 2, columns.length);
      sheet.getRow(2).height = 32;
      sheet.addRow(columns).font = { bold: true };
      sheet.views = [{ state: "frozen", ySplit: 3 }];
      for (const row of rows) sheet.addRow(row);
      sheet.columns.forEach((c) => {
        c.width = 30;
        c.alignment = { wrapText: true, vertical: "top" };
      });
      res.send(await book.xlsx.writeBuffer());
      return;
    }
    res.type("application/pdf");
    const { default: PDF } = await import("pdfkit");
    const doc = new PDF({ layout: "landscape", size: "A4", margin: 32 });
    doc.pipe(res);
    doc
      .fontSize(14)
      .text(title)
      .moveDown(0.5)
      .fontSize(10)
      .text(summary || "")
      .moveDown();
    doc.fontSize(8);
    const width = (doc.page.width - 64) / columns.length;
    function line(values, header = false) {
      const cells = values.map((v) =>
        typeof v === "number" ? v.toFixed(2) : String(v ?? ""),
      );
      const h =
        Math.max(
          ...cells.map((v) => doc.heightOfString(v, { width: width - 8 })),
        ) + 12;
      if (doc.y + h > doc.page.height - 35) {
        doc.addPage();
        if (!header) line(columns, true);
      }
      const y = doc.y;
      doc.fillColor(header ? "#2563EB" : "#14283F");
      cells.forEach((v, i) =>
        doc.text(v, 32 + i * width, y, { width: width - 8 }),
      );
      doc.x = 32;
      doc.y = y + h;
    }
    line(columns, true);
    for (const row of rows) line(row);
    if (!rows.length) doc.text("No entries for this selection.");
    doc.end();
  },
);
