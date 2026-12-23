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
test("identity, CSRF, roles and revocation", async () => {
  const c = request.agent(app);
  await c.post("/api/v1/auth/register").send(login).expect(403);
  await post(c, "auth/register", { ...login, role: "Manager" }).expect(422);
  await post(c, "auth/register", login).expect(201);
  await post(c, "auth/login", login).expect(200);
  expect((await c.get("/api/v1/auth/me")).body.hash).toBeUndefined();
  await c.get("/api/v1/users").expect(403);
  await post(c, "auth/refresh", {}).expect(204);
  await User.updateOne({ email: login.email }, { active: false });
  await c.get("/api/v1/auth/me").expect(401);
  await User.updateOne({ email: login.email }, { active: true });
  const cookies = (await post(c, "auth/login", login)).headers["set-cookie"]
    .map((v) => v.split(";")[0])
    .join("; ");
  await post(c, "auth/logout", {}).expect(204);
  await request(app).get("/api/v1/auth/me").set("Cookie", cookies).expect(401);
});

export async function admin() {
  await User.updateOne({ email: login.email }, { role: "Super Admin" });
  const c = request.agent(app);
  await post(c, "auth/login", login).expect(200);
  return c;
}
test("SKU uniqueness, public projection and archiving", async () => {
  const c = await admin();
  const category = (await post(c, "categories", { name: "PE" }).expect(201))
    .body._id;
  await post(c, "warehouses", { name: "Main" }).expect(201);
  const data = {
    name: "Cover",
    sku: "pe1",
    category,
    unit: "piece",
    material: "PE",
    color: "Blue",
    variant: "Small",
    price: 15000,
    threshold: 1,
    published: true,
  };
  const row = (await post(c, "products", data).expect(201)).body;
  const photoURL = "/api/v1/products/" + row._id;
  const upload = (agent, bytes) =>
    agent
      .put(photoURL)
      .set("Origin", origin)
      .field("product", JSON.stringify(data))
      .attach("photo", bytes, "cover.png");
  const valid = await (
    await import("sharp")
  )
    .default({
      create: { width: 1800, height: 600, channels: 3, background: "blue" },
    })
    .png()
    .toBuffer();
  await upload(request(app), valid).expect(401);
  await upload(c, Buffer.from("invalid")).expect(422);
  const saved = (await upload(c, valid).expect(200)).body;
  expect(saved.image).toMatch(/^\/api\/v1\/product-images\//);
  const response = await request(app)
    .get(saved.image)
    .expect(200)
    .expect("Content-Type", /image\/webp/);
  expect(
    (await (await import("sharp")).default(response.body).metadata()).width,
  ).toBe(1600);
  await c
    .put(photoURL)
    .set("Origin", origin)
    .send({ ...data, image: saved.image, published: false })
    .expect(200);
  await request(app).get(saved.image).expect(404);
  await c.get(saved.image).expect(200);
  await c
    .put(photoURL)
    .set("Origin", origin)
    .send({ ...data, image: "" })
    .expect(200);
  await c.get(saved.image).expect(404);
  await post(c, "products", data).expect(409);
  expect(
    (await c.get("/api/v1/public/products")).body[0].threshold,
  ).toBeUndefined();
  await c
    .put("/api/v1/products/" + row._id)
    .set("Origin", origin)
    .send({ ...data, unit: "kg" })
    .expect(409);
  await c
    .delete("/api/v1/products/" + row._id)
    .set("Origin", origin)
    .expect(200);
  expect((await c.get("/api/v1/public/products")).body).toHaveLength(0);
  await post(c, "products", { ...data, sku: "PE2" }).expect(201);
});

async function stockIds() {
  return {
    product: (await mongoose.model("Product").findOne({ sku: "PE2" })).id,
    warehouse: (await mongoose.model("Warehouse").findOne()).id,
  };
}
test("adjustment, duplicate rejection and negative stock guard", async () => {
  const c = await admin();
  const body = {
    ...(await stockIds()),
    key: randomUUID(),
    quantity: 2,
    rate: 10000,
    notes: "Count",
    opening: true,
    add: true,
  };
  await post(c, "stock-adjustments", body).expect(201);
  await post(c, "stock-adjustments", body).expect(409);
  await post(c, "stock-adjustments", {
    ...body,
    key: randomUUID(),
    add: false,
    opening: false,
    quantity: 3,
  }).expect(409);
  expect((await c.get("/api/v1/inventory")).body[0]).toMatchObject({
    quantity: 2,
    value: 20000,
  });
  expect(await mongoose.model("Movement").countDocuments()).toBe(1);
});

test("supplier receipt, payment and purchase return", async () => {
  const c = await admin();
  const party = (
    await post(c, "suppliers", { name: "Mill", phone: "123" }).expect(201)
  ).body._id;
  const reference = (
    await post(c, "purchases", {
      ...(await stockIds()),
      key: randomUUID(),
      quantity: 8,
      party,
      paid: 0,
      rate: 10000,
      notes: "Delivery",
    }).expect(201)
  ).body._id;
  const payment = {
    reference,
    key: randomUUID(),
    paid: 30000,
    notes: "First payment",
  };
  await post(c, "payments", payment).expect(201);
  await post(c, "payments", payment).expect(409);
  await post(c, "purchase-returns", {
    reference,
    key: randomUUID(),
    quantity: 1,
    notes: "Spare",
  }).expect(201);
  expect((await c.get("/api/v1/purchases")).body[0].remaining).toBe(40000);
  expect((await c.get("/api/v1/inventory")).body[0].quantity).toBe(9);
});

test("sale, collection, refund, invoice and rollback", async () => {
  const c = await admin();
  const party = (
    await post(c, "customers", { name: "Shop", phone: "321" }).expect(201)
  ).body._id;
  const order = {
    ...(await stockIds()),
    key: randomUUID(),
    quantity: 3,
    party,
    paid: 15000,
    notes: "Counter",
  };
  const reference = (await post(c, "sales", order).expect(201)).body._id;
  expect((await c.get("/api/v1/sales")).body[0].remaining).toBe(30000);
  const payment = {
    reference,
    key: randomUUID(),
    paid: 30000,
    notes: "Balance",
  };
  await post(c, "collections", payment).expect(201);
  await post(c, "collections", { ...payment, key: randomUUID() }).expect(409);
  const returned = await post(c, "sale-returns", {
    reference,
    key: randomUUID(),
    quantity: 1,
    notes: "Unused",
  }).expect(201);
  expect(returned.body.paid).toBe(15000);
  expect((await c.get("/api/v1/inventory")).body[0]).toMatchObject({
    quantity: 7,
    value: 70000,
  });
  const pdf = await c.get("/api/v1/sales/" + reference + "/pdf").expect(200);
  expect(pdf.body.subarray(0, 4).toString()).toBe("%PDF");
  const old = mongoose.model("Audit").create;
  try {
    mongoose.model("Audit").create = async () => {
      throw new Error("test failure");
    };
    await post(c, "sales", { ...order, key: randomUUID() }).expect(500);
  } finally {
    mongoose.model("Audit").create = old;
  }
  expect((await c.get("/api/v1/inventory")).body[0].quantity).toBe(7);
  expect((await c.get("/api/v1/sales")).body).toHaveLength(1);
}, 20000);

test("trial balance, expense, transfer and exports", async () => {
  const c = await admin();
  const body = { notes: "Office", account: "Cash", paid: 5000 };
  await post(c, "expenses", {
    ...body,
    key: randomUUID(),
    category: "Rent",
  }).expect(201);
  await post(c, "transfers", { ...body, key: randomUUID(), to: "Bank" }).expect(
    201,
  );
  const report = (await c.get("/api/v1/reports").expect(200)).body;
  expect(report.rows.reduce((n, r) => n + r.debit - r.credit, 0)).toBe(0);
  expect(report).toMatchObject({
    gross: 10000,
    profit: 5000,
    revenue: 30000,
    expenses: 5000,
  });
  expect(
    report.rows.find((r) => r._id === "Inventory").debit -
      report.rows.find((r) => r._id === "Inventory").credit,
  ).toBe(70000);
  await c.get("/api/v1/reports/pdf").expect(200);
  await c.get("/api/v1/reports/xlsx").expect(200);
}, 20000);

test("job custody, waste and quote pricing", async () => {
  const c = await admin();
  const party = (await mongoose.model("Supplier").findOne()).id;
  const reference = (
    await post(c, "job-work", {
      ...(await stockIds()),
      party,
      key: randomUUID(),
      notes: "Stitch",
      quantity: 5,
    }).expect(201)
  ).body._id;
  await post(c, "job-work/receive", {
    reference,
    quantity: 2,
    waste: 1,
    key: randomUUID(),
    notes: "Partial",
  }).expect(201);
  expect((await c.get("/api/v1/job-work")).body[0]).toMatchObject({
    pending: 2,
    waste: 1,
    value: 20000,
  });
  await post(c, "public/quotations", {
    name: "Buyer",
    phone: "123",
    notes: "Custom cover",
  }).expect(201);
  const pricing = {
    length: 100,
    width: 100,
    quantity: 2,
    rate: 15000,
    charges: 300,
    discount: 100,
    tax: 20,
    unit: "cm",
  };
  expect(
    (await post(c, "quotations/price", pricing).expect(200)).body.total,
  ).toBe(30220);
  expect(
    (await post(c, "quotations/price", { ...pricing, unit: "in" })).body
      .squareMeters,
  ).toBe(12.9032);
});

test("online ordering settings, product price and cancellation", async () => {
  const c = await admin();
  const { product } = await stockIds();
  const order = {
    name: "Shop",
    phone: "321",
    address: "Shop street",
    method: "COD",
    items: [{ product, quantity: 2 }],
    key: randomUUID(),
  };
  await post(c, "orders", order).expect(409);
  await c
    .put("/api/v1/settings")
    .set("Origin", origin)
    .send({ enabled: true, delivery: 500, bank: "", whatsapp: "" })
    .expect(200);
  const row = (await post(c, "orders", order).expect(201)).body;
  expect(row.total).toBe(30500);
  await post(c, "orders", order).expect(409);
  await post(c, "orders/" + row._id + "/cancel", {}).expect(200);
});

test("discounted basket, atomic line return and payment allocation", async () => {
  const c = await admin();
  const { product, warehouse } = await stockIds();
  const party = (await mongoose.model("Customer").findOne()).id;
  const second = (
    await post(c, "products", {
      name: "Extra",
      sku: "ADD",
      category: String((await mongoose.model("Category").findOne()).id),
      unit: "piece",
      material: "PE",
      color: "Blue",
      variant: "M",
      price: 5000,
      threshold: 1,
      published: false,
    }).expect(201)
  ).body._id;
  const base = { notes: "Basket test", warehouse, key: randomUUID() };
  const body = {
    ...base,
    party,
    items: [
      { product, quantity: 1 },
      { product: second, quantity: 1 },
    ],
    discount: 1000,
    paid: 0,
  };
  await post(c, "sales/basket", body).expect(409);
  await post(c, "stock-adjustments", {
    ...base,
    key: randomUUID(),
    product: second,
    quantity: 1,
    add: true,
    rate: 3000,
  }).expect(201);
  const sale = (await post(c, "sales/basket", body).expect(201)).body;
  expect(sale.total).toBe(19000);
  await post(c, "sales/basket", body).expect(409);
  await post(c, "sale-returns", {
    notes: "Return",
    key: randomUUID(),
    product: second,
    quantity: 1,
    reference: sale._id,
  }).expect(201);
  const pay = { notes: "Payment", party, paid: 15000, key: randomUUID() };
  const result = (await post(c, "collections/allocate", pay).expect(201)).body;
  expect(result.advance).toBe(750);
  const next = await post(c, "sales/basket", {
    ...base,
    key: randomUUID(),
    party,
    items: [{ product: second, quantity: 1 }],
    paid: 0,
  }).expect(201);
  expect(next.body.appliedAdvance).toBe(750);
  expect(
    (await c.get("/api/v1/sales")).body.find((x) => x._id === next.body._id)
      .remaining,
  ).toBe(4250);
  await post(c, "collections/allocate", pay).expect(409);
});
