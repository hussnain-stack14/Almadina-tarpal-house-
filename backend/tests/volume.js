import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
export async function seedVolume(uri) {
  if (
    !uri.startsWith("mongodb://127.0.0.1:") ||
    mongoose.connection.getClient().options.hosts[0].port !==
      Number(new URL(uri.split("?")[0]).port)
  )
    throw Error("Disposable server required");
  const id = () => new mongoose.Types.ObjectId();
  const create = async (model, docs) =>
    mongoose.model(model).collection.insertMany(docs);
  const warehouse = id(),
    category = id();
  await create("Category", [{ _id: category, name: "Covers", active: true }]);
  await create("Warehouse", [{ _id: warehouse, name: "Main", active: true }]);
  const products = Array.from({ length: 1000 }, (_, i) => ({
    _id: id(),
    name: "Transport cover " + i,
    sku: "T-" + i,
    category,
    unit: "piece",
    material: "PE",
    color: "Blue",
    variant: "10 ft",
    price: 150000,
    threshold: 5,
    published: true,
    active: true,
  }));
  const parties = (prefix, n) =>
    Array.from({ length: n }, (_, i) => ({
      _id: id(),
      name: prefix + " " + i,
      phone: String(3000000000 + i),
      active: true,
    }));
  const customers = parties("Customer", 1000),
    suppliers = parties("Supplier", 100);
  await create("Product", products);
  await create("Customer", customers);
  await create("Supplier", suppliers);
  const book = (a, b, n) => [
    { account: a, debit: n, credit: 0 },
    { account: b, credit: n, debit: 0 },
  ];
  for (let batch = 0; batch < 10; batch++) {
    const vouchers = [],
      dues = [],
      moves = [];
    for (const [i, p] of products.entries()) {
      for (const sale of [false, true]) {
        const party = sale ? customers[i] : suppliers[i % 100],
          type = sale ? "sale" : "purchase",
          quantity = sale ? 2 : 3,
          total = 300000,
          paid = i % 3 ? total : 100000,
          delta = sale ? -2 : 3,
          before = batch + (sale ? 3 : 0);
        const createdAt = new Date(
          Date.UTC(2025, 0, 1) +
            (batch * 1000 + i) * 3000000 +
            Number(sale) * 1000,
        );
        const lines = sale
          ? [
              ...book("Receivables", "Sales", total),
              ...book("Cost of sales", "Inventory", 200000),
              ...book("Cash", "Receivables", paid),
            ]
          : [
              ...book("Inventory", "Payables", total),
              ...book("Payables", "Cash", paid),
            ];
        const _id = id();
        vouchers.push({
          _id,
          type,
          product: p._id,
          item: p.name,
          quantity,
          warehouse,
          party: party._id,
          partyName: party.name,
          key: randomUUID(),
          notes: "Load fixture",
          total,
          paid,
          lines,
          createdAt,
          account: "Cash",
          cost: quantity * 100000,
        });
        dues.push({
          _id,
          type,
          party: party._id,
          remaining: total - paid,
          units: quantity,
          cost: quantity * 100000,
          createdAt,
        });
        moves.push({
          type,
          reference: String(_id),
          product: p._id,
          warehouse,
          unit: "piece",
          delta,
          before,
          after: before + delta,
          value: delta * 100000,
          createdAt,
        });
      }
    }
    await create("Voucher", vouchers);
    await create("Due", dues);
    await create("Movement", moves);
  }
  await create(
    "Stock",
    products.map((p) => ({
      product: p._id,
      warehouse,
      quantity: 10,
      value: 1000000,
    })),
  );
}
