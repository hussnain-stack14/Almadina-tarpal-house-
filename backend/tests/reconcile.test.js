import { beforeAll, afterAll, test, expect } from "vitest";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import request from "supertest";
import { randomUUID } from "node:crypto";
let db, app, User;
const origin = "http://localhost:3000";
const login = { email: "test@example.org", password: randomUUID() };
const post = (client, path, body) =>
  client
    .post("/api/v1/" + path)
    .set("Origin", origin)
    .send(body);
beforeAll(async () => {
  db = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  Object.assign(process.env, {
    MONGODB_URI: db.getUri(),
    JWT_SECRET: randomUUID(),
    ORIGIN: origin,
  });
  app = (await import("../src/app.js")).default;
  User = mongoose.model("User");
  await mongoose.connect(db.getUri());
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
}, 300000);
afterAll(async () => {
  await mongoose.disconnect();
  await db?.stop();
});

import Excel from "exceljs";
async function setup() {
  const c = request.agent(app);
  await post(c, "auth/register", login).expect(201);
  await User.updateOne({ email: login.email }, { role: "Super Admin" });
  await post(c, "auth/login", login).expect(200);
  const create = async (path, data) =>
    (await post(c, path, data).expect(201)).body._id;
  const category = await create("categories", { name: "Tarps" });
  const warehouse = await create("warehouses", { name: "Shop" });
  const supplier = await create("suppliers", { name: "Mill", phone: "111" });
  const customer = await create("customers", { name: "Buyer", phone: "222" });
  const product = await create("products", {
    name: "Cover",
    category,
    sku: "T1",
    unit: "piece",
    variant: "L",
    color: "Blue",
    material: "PE",
    threshold: 2,
    price: 150000,
    published: true,
  });
  return { c, warehouse, product, customer, supplier, category };
}
test("reconcile stock, cash, all exports and job custody in a clean database", async () => {
  const { c, warehouse, product, customer, supplier, category } = await setup();
  const get = async (path) => (await c.get("/api/v1/" + path).expect(200)).body;
  const send = async (path, data, status = 201) =>
    (
      await post(c, path, { key: randomUUID(), notes: path, ...data }).expect(
        status,
      )
    ).body;
  const trial = async () => {
    const report = await get("reports");
    expect(report.rows.reduce((n, x) => n + x.debit - x.credit, 0)).toBe(0);
    return Object.fromEntries(
      report.rows.map((r) => [r._id, r.debit - r.credit]),
    );
  };
  await send("opening-cash", { paid: 10000000, date: "2025-01-01" });
  await send("opening-cash", { paid: 10000000 }, 409);
  await send(
    "expenses",
    { category: "Rent", account: "Cash", paid: 1, date: "2024-12-31" },
    409,
  );
  const purchase = await send("purchases", {
    product,
    warehouse,
    quantity: 100,
    rate: 100000,
    party: supplier,
    paid: 0,
    date: "2025-01-02",
  });
  expect(purchase.createdAt.slice(0, 10)).toBe("2025-01-02");
  await send("payments", {
    reference: purchase._id,
    paid: 6000000,
    date: "2025-01-03",
  });
  expect((await get("purchases"))[0].remaining).toBe(4000000);
  expect((await trial()).Payables).toBe(-4000000);
  const sale = await send("sales/basket", {
    items: [{ product, quantity: 20 }],
    warehouse,
    party: customer,
    paid: 0,
  });
  await send("collections", { reference: sale._id, paid: 2000000 });
  expect((await get("sales"))[0].remaining).toBe(1000000);
  expect((await trial()).Receivables).toBe(1000000);
  expect((await get("inventory"))[0]).toMatchObject({
    quantity: 80,
    value: 8000000,
  });
  expect((await get("reports")).gross).toBe(1000000);
  await send("expenses", { category: "Rent", paid: 200000, account: "Cash" });
  expect((await get("reports")).profit).toBe(800000);
  await send("collections/allocate", { party: customer, paid: 1000000 });
  await send("payments/allocate", { party: supplier, paid: 4000000 });
  expect(await trial()).toMatchObject({
    Payables: 0,
    Receivables: 0,
    Inventory: 8000000,
    Cash: 2800000,
  });
  for (const path of ["sales", "purchases"])
    expect((await get(path))[0].remaining).toBe(0);
  for (const path of ["customers", "suppliers"])
    expect(
      (await get(path + "/ledger")).reduce(
        (n, v) => n + (v.total || 0) - (v.paid || 0),
        0,
      ),
    ).toBe(0);
  expect(
    (await get("cashbook"))
      .flatMap((v) => v.lines)
      .filter((l) => l.account === "Cash")
      .reduce((n, l) => n + l.debit - l.credit, 0),
  ).toBe(2800000);
  await send(
    "stock-adjustments",
    { warehouse, product, date: "2025-01-01", add: true, rate: 1, quantity: 1 },
    409,
  );
  await send(
    "expenses",
    { category: "Rent", paid: 1, account: "Cash", date: "2099-01-01" },
    422,
  );
  for (const kind of [
    "sales",
    "purchases",
    "customers",
    "suppliers",
    "inventory",
    "expenses",
    "cashbook",
    "profit",
  ]) {
    const url = "/api/v1/exports/" + kind + "/";
    const query = { party: kind === "customers" ? customer : supplier };
    const pdf = await c
      .get(url + "pdf")
      .query(query)
      .expect(200);
    expect(pdf.body.subarray(0, 4).toString()).toBe("%PDF");
    const file = await c
      .get(url + "xlsx")
      .query(query)
      .buffer(true)
      .parse((res, done) => {
        let chunks = [];
        res.on("data", (d) => chunks.push(d));
        res.on("end", () => done(null, Buffer.concat(chunks)));
      })
      .expect(200);
    const book = new Excel.Workbook();
    await book.xlsx.load(file.body);
    const sheet = book.worksheets[0];
    expect(sheet.rowCount).toBeGreaterThan(3);
    if (kind === "profit") expect(sheet.lastRow.getCell(2).value).toBe(8000);
    if (kind === "cashbook")
      expect(sheet.getCell("A2").value).toContain("Opening 100000.00");
    if (kind === "cashbook") expect(sheet.lastRow.getCell(7).value).toBe(28000);
    if (["customers", "suppliers"].includes(kind))
      expect(sheet.lastRow.getCell(7).value).toBe(0);
  }
  const raw = (
    await post(c, "products", {
      name: "Roll",
      category,
      sku: "T2",
      unit: "m",
      variant: "Wide",
      material: "PE",
      color: "Green",
      threshold: 1,
      price: 5000,
      published: false,
    }).expect(201)
  ).body._id;
  await send("stock-adjustments", {
    product: raw,
    warehouse,
    rate: 1000,
    quantity: 100,
    opening: true,
    add: true,
  });
  const reference = (
    await send("job-work", {
      party: supplier,
      warehouse,
      product: raw,
      quantity: 100,
    })
  )._id;
  await send("job-work/receive", { reference, quantity: 70, waste: 5 });
  expect((await get("job-work"))[0]).toMatchObject({
    sent: 100,
    waste: 5,
    pending: 25,
    value: 25000,
  });
  await send("job-work/receive", { reference, quantity: 26, waste: 0 }, 409);
  await send("job-work/charges", {
    reference,
    service: "Stitching",
    total: 500000,
  });
  await send("job-work/payments", { reference, account: "Cash", paid: 300000 });
  await send(
    "job-work/payments",
    { reference, account: "Cash", paid: 200001 },
    409,
  );
  expect((await get("inventory")).find((s) => s.product === raw)).toMatchObject(
    { quantity: 70, value: 70000 },
  );
  expect(await trial()).toMatchObject({
    Payables: -200000,
    "External material": 25000,
    Inventory: 8070000,
    "Expense / Stitching": 500000,
    "Expense / Wastage": 5000,
    Cash: 2500000,
  });
  expect(
    (await get("suppliers/ledger")).reduce(
      (n, v) => n + (v.total || 0) - (v.paid || 0),
      0,
    ),
  ).toBe(200000);
  expect((await get("job-work"))[0].charges).toHaveLength(2);

  expect((await get("reports")).profit).toBe(295000);
  expect(await get("expenses")).toHaveLength(3);
  const prefs = {
    business: "Demo Shop",
    currency: "PKR",
    prefix: "ATH",
    warehouse,
    logo: "https://example.org/mark.png",
    phone: "100",
    email: "demo@example.org",
    footer: "Thank you",
    methods: ["Cash", "Bank"],
    enabled: false,
    delivery: 0,
    bank: "Disabled transfer instructions",
    whatsapp: "",
  };
  const save = (data) =>
    c.put("/api/v1/settings").set("Origin", origin).send(data);
  await save(prefs).expect(200);
  expect(await get("settings")).toMatchObject(prefs);
  const visible = await get("public/settings");
  expect(visible.warehouse).toBeUndefined();
  expect(visible.methods).toBeUndefined();
  expect(visible.prefix).toBeUndefined();
  expect(visible.bank).toBe("");
  await save({ ...prefs, currency: "USD" }).expect(409);
  await send(
    "expenses",
    { category: "Transport", account: "JazzCash", paid: 500 },
    422,
  );
  for (const [resource, record] of Object.entries({
    warehouses: warehouse,
    suppliers: supplier,
    products: raw,
    categories: category,
  }))
    await c
      .delete("/api/v1/" + resource + "/" + record)
      .set("Origin", origin)
      .expect(409);
  for (const resource of [
    "categories",
    "warehouses",
    "suppliers",
    "customers",
    "products",
  ]) {
    const fields =
      resource === "products"
        ? {
            category,
            sku: "EDIT",
            unit: "piece",
            material: "PE",
            color: "Grey",
            variant: "5m",
            price: 3000,
            threshold: 1,
            published: false,
          }
        : ["customers", "suppliers"].includes(resource)
          ? { phone: "999" }
          : {};
    const created = await post(c, resource, { ...fields, name: "Temp" }).expect(
      201,
    );
    const url = "/api/v1/" + resource + "/" + created.body._id;
    await c
      .put(url)
      .set("Origin", origin)
      .send({ ...fields, name: "Changed" })
      .expect(200);
    expect(
      (await get(resource)).rows.find((x) => x._id === created.body._id).name,
    ).toBe("Changed");
    expect(
      (await c.delete(url).set("Origin", origin).expect(200)).body.active,
    ).toBe(false);
    await c
      .put(url)
      .set("Origin", origin)
      .send({ ...fields, name: "Restored", active: true })
      .expect(200);
  }
  await User.updateOne({ email: login.email }, { role: "Manager" });
  await send(
    "expenses",
    { date: "2025-01-01", account: "Cash", category: "Rent", paid: 1 },
    403,
  );
}, 60000);
