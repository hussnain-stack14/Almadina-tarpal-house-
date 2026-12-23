import mongoose from "mongoose";
import { z } from "zod";
import { id } from "./catalog.js";
import { check } from "./auth.js";
import { Voucher, localDay } from "./posting.js";

export function documentFor(receipt = false) {
  return async (req, res) => {
    const thermal =
      z.enum(["a4", "80mm"]).default("a4").parse(req.query.paper) === "80mm";
    const v = await Voucher.findById(id.parse(req.params.id));
    const customer = ["sale", "collection"].includes(v?.type);
    check(
      v &&
        (receipt
          ? [
              "sale",
              "purchase",
              "collection",
              "payment",
              "processing payment",
            ].includes(v.type) && v.paid > 0
          : v.type === "sale"),
      404,
      "Document unavailable",
    );
    check(customer || req.user.role !== "Salesperson", 403, "Access denied");
    const settings = await mongoose.model("Settings").findById("shop");
    const party =
      v.partyName ||
      (v.party
        ? (
            await mongoose
              .model(customer ? "Customer" : "Supplier")
              .findById(v.party)
          )?.name
        : "Walk-in");
    const { default: PDF } = await import("pdfkit");
    const margin = thermal ? 13 : 44;
    const doc = new PDF({
      size: thermal ? [(80 * 72) / 25.4, 600] : "A4",
      margin,
    });
    res.type("application/pdf");
    doc.pipe(res);
    const width = doc.page.width - margin * 2;
    const fmt = (n) =>
      (settings?.currency || "PKR") + " " + (n / 100).toFixed(2);
    const title = receipt
      ? customer
        ? "Customer receipt"
        : "Supplier payment voucher"
      : "Sales invoice";
    const reference = (receipt ? "PAY" : v.invoicePrefix || "INV") + "-" + v.id;
    const size = thermal ? 9 : 11;
    function line(text, bold = false, pt = size) {
      doc
        .font(bold ? "Helvetica-Bold" : "Helvetica")
        .fontSize(pt)
        .fillColor(bold ? "#14283F" : "#334155")
        .text(text, margin, doc.y, { width, lineGap: 2 });
    }
    function rule() {
      doc.y += 5;
      doc
        .moveTo(margin, doc.y)
        .lineTo(margin + width, doc.y)
        .strokeColor("#94A3B8")
        .stroke();
      doc.y += 8;
    }
    function space(h) {
      if (doc.y + h > doc.page.height - margin) {
        doc.addPage();
        line(title + " / continued", true);
        line(reference);
        rule();
      }
    }
    line(
      settings?.business || "Almadina Tarpal House",
      true,
      thermal ? 12 : 21,
    );
    line(
      [settings?.address, settings?.phone, settings?.email]
        .filter(Boolean)
        .join(" | "),
    );
    rule();
    line(title, true, thermal ? 12 : 16);
    line(reference);
    line(localDay(v.createdAt) + "   /   " + (party || "Account"));
    rule();
    if (!receipt) {
      const items = v.items.length
        ? v.items
        : [{ label: v.item, quantity: v.quantity, subtotal: v.total }];
      for (const item of items) {
        doc.font("Helvetica-Bold").fontSize(size);
        space(doc.heightOfString(item.label, { width, lineGap: 2 }) + 55);
        line(item.label, true);
        line(
          item.quantity +
            " x " +
            fmt(item.subtotal / item.quantity) +
            "   =   " +
            fmt(item.subtotal),
        );
        doc.y += 5;
      }
      space(126);
      rule();
      if (v.discount) line("Discount   " + fmt(v.discount));
      line("Total   " + fmt(v.total), true, thermal ? 11 : 14);
      line("Paid at sale   " + fmt(v.paid) + "   " + v.account);
      line("Advance used   " + fmt(v.appliedAdvance || 0));
      line(
        "Balance at sale   " + fmt(v.total - v.paid - (v.appliedAdvance || 0)),
        true,
      );
    } else {
      for (const a of v.allocations) {
        space(46);
        line("Invoice " + a.invoice);
        line(fmt(a.amount), true);
      }
      if (v.reference) line("Reference " + v.reference);
      if (["sale", "purchase"].includes(v.type)) line("Invoice " + v.id);
      space(90);
      rule();
      line(
        (customer ? "Received" : "Paid") + "   " + fmt(v.paid),
        true,
        thermal ? 11 : 14,
      );
      line("Account   " + v.account);
      if (v.advance) line("Advance   " + fmt(v.advance));
    }
    if (v.notes || settings?.footer) {
      space(50);
      rule();
      if (v.notes) line(v.notes);
      if (settings?.footer) line(settings.footer);
    }
    doc.end();
  };
}
