import { mkdirSync, writeFileSync } from "node:fs";
function sample(name, data) {
  if (process.env.ATH_SAMPLES === "1") {
    mkdirSync("../docs/samples", { recursive: true });
    writeFileSync("../docs/samples/" + name + ".pdf", data);
  }
}
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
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
import { backup, restore, mirrorArchive } from "../src/recovery.js";
import { randomBytes } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import bcrypt from "bcryptjs";

async function employee(role) {
  const user = {
    email: randomUUID() + "@example.test",
    password: randomUUID(),
  };
  await User.create({
    email: user.email,
    hash: await bcrypt.hash(user.password, 12),
    role,
  });
  const agent = request.agent(app);
  const response = await post(agent, "auth/login", user).expect(200);
  for (const cookie of response.headers["set-cookie"]) {
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);
  }
  return agent;
}
test("two staff, stock contention, settlement and independent recovery", async () => {
  const { c, product, warehouse, supplier, customer } = await setup();
  const other = await employee("Manager");
  const doc = (body) => ({ notes: "Counter", key: randomUUID(), ...body });
  const stock = { product, warehouse };
  const run = async (path, body) =>
    (await post(c, path, doc(body)).expect(201)).body;
  const race = async (path, a, b, expected) => {
    const result = await Promise.all([post(c, path, a), post(other, path, b)]);
    expect(result.map((r) => r.status).sort()).toEqual(expected);
    return result.find((r) => r.status === 201).body;
  };
  expect((await c.get("/api/v1/dashboard").expect(200)).body.rows).toHaveLength(
    0,
  );
  await run("opening-cash", { paid: 10000000 });
  expect(
    (await other.get("/api/v1/reports").expect(200)).body.rows.find(
      (r) => r._id === "Cash",
    ).debit,
  ).toBe(10000000);
  await run("purchases", {
    ...stock,
    quantity: 10,
    rate: 100000,
    party: supplier,
    paid: 0,
  });
  const sell = () =>
    doc({
      warehouse,
      party: customer,
      items: [{ product, quantity: 7 }],
      paid: 0,
    });
  await race("sales/basket", sell(), sell(), [201, 409]);
  const same = doc({
    warehouse,
    party: customer,
    items: [{ product, quantity: 1 }],
    paid: 0,
  });
  await race("sales/basket", same, same, [201, 409]);
  const customerPay = () => doc({ party: customer, paid: 550000 });
  await race("collections/allocate", customerPay(), customerPay(), [201, 201]);
  const repeat = doc({ party: customer, paid: 100000 });
  await race("collections/allocate", repeat, repeat, [201, 409]);
  const supplierPay = () => doc({ party: supplier, paid: 500000 });
  await race("payments/allocate", supplierPay(), supplierPay(), [201, 201]);
  expect(
    await mongoose.model("Due").countDocuments({ remaining: { $ne: 0 } }),
  ).toBe(0);
  const adjust = () => doc({ ...stock, add: true, quantity: 4, rate: 100000 });
  await race("stock-adjustments", adjust(), adjust(), [201, 201]);
  await run("stock-adjustments", {
    ...stock,
    add: false,
    quantity: 1,
    rate: 0,
    notes: "Damaged stock",
  });
  const job = await run("job-work", { ...stock, party: supplier, quantity: 8 });
  const receipt = () => doc({ reference: job._id, quantity: 6, waste: 1 });
  await race("job-work/receive", receipt(), receipt(), [201, 409]);
  expect((await mongoose.model("Job").findById(job._id)).pending).toBe(1);
  await run("transfers", { account: "Cash", to: "Bank", paid: 50000 });
  const inventory = await mongoose.model("Stock").findOne(stock);
  expect(inventory.quantity).toBe(7);
  const moves = await mongoose.model("Movement").find(stock);
  expect(moves.reduce((a, r) => a + r.delta, 0)).toBe(inventory.quantity);
  expect(moves.reduce((a, r) => a + r.value, 0)).toBe(inventory.value);
  const report = (await c.get("/api/v1/reports").expect(200)).body;
  const balances = Object.fromEntries(
    report.rows.map((r) => [r._id, r.debit - r.credit]),
  );
  expect(balances).toMatchObject({
    Cash: 10150000,
    Bank: 50000,
    Payables: 0,
    Receivables: 0,
    Inventory: 700000,
    "External material": 100000,
    "Expense / Wastage": 100000,
  });
  expect(Object.values(balances).reduce((a, b) => a + b, 0)).toBe(0);
  expect(report).toMatchObject({
    revenue: 1200000,
    gross: 400000,
    expenses: 100000,
    profit: 1000000,
  });
  const dashboard = (await c.get("/api/v1/dashboard").expect(200)).body;
  for (const metric of ["gross", "revenue", "profit", "expenses"])
    expect(dashboard[metric]).toBe(report[metric]);
  const query = await mongoose
    .model("Due")
    .find({ type: "sale", party: customer, remaining: { $gt: 0 } })
    .sort({ createdAt: 1 })
    .explain("executionStats");
  const indexes = await mongoose.model("Due").collection.indexes();
  expect(
    indexes.some((i) => i.key.party === 1 && i.key.createdAt === 1),
  ).toBeTruthy();
  const { executionTimeMillis, totalDocsExamined, totalKeysExamined } =
    query.executionStats;
  console.log(
    "Due lookup",
    JSON.stringify({
      executionTimeMillis,
      totalDocsExamined,
      totalKeysExamined,
    }),
  );
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  for (const [kind, type, expected] of [
    ["sales", "sale", "Balance at sale"],
    ["receipts", "collection", "Customer receipt"],
    ["receipts", "payment", "Supplier payment voucher"],
  ]) {
    const voucher = await mongoose.model("Voucher").findOne({ type });
    for (const paper of ["a4", "80mm"]) {
      const result = await c
        .get("/api/v1/" + kind + "/" + voucher.id + "/pdf?paper=" + paper)
        .expect(200);
      sample(type + "-" + paper, result.body);
      const task = getDocument({
        data: new Uint8Array(result.body),
        verbosity: 0,
      });
      try {
        const pdf = await task.promise;
        let content = "";
        for (let n = 1; n <= pdf.numPages; n++) {
          const page = await pdf.getPage(n);
          expect(Math.round(page.view[2])).toBe(paper === "a4" ? 595 : 227);
          for (const item of (await page.getTextContent()).items) {
            content += item.str + " ";
            expect(item.transform[4] + item.width).toBeLessThanOrEqual(
              page.view[2] + 1,
            );
            expect(item.transform[5]).toBeGreaterThan(paper === "a4" ? 40 : 10);
          }
        }
        expect(content).toContain(expected);
        expect(content).toContain((voucher.paid / 100).toFixed(2));
        expect(content).toContain("PKR");
      } finally {
        await task.destroy();
      }
    }
  }
  const client = mongoose.connection.getClient();
  const dir = await mkdtemp(join(tmpdir(), "ath-"));
  const secret = randomBytes(32).toString("hex");
  const path = await backup(client, dir, secret);
  try {
    expect((await readFile(path)).includes(Buffer.from(login.email))).toBe(
      false,
    );
    await expect(
      restore(client, path, randomBytes(32).toString("hex")),
    ).rejects.toThrow();
    const mirror = join(dir, "mirror");
    mkdirSync(mirror);
    const replica = await mirrorArchive(path, mirror, secret);
    await expect(mirrorArchive(path, mirror, secret)).rejects.toThrow();
    expect(await readFile(replica)).toEqual(await readFile(path));
    const target = client.db(await restore(client, replica, secret));
    expect(target.databaseName).not.toBe(client.db().databaseName);
    const names = async (db) =>
      (await db.listCollections().toArray())
        .map((c) => c.name)
        .filter((n) => n !== "sessions" && !n.startsWith("system."))
        .sort();
    expect(await names(target)).toEqual(await names(client.db()));
    let count = 0;
    for (const { name } of await target.listCollections().toArray()) {
      const rows = async (db) =>
        db.collection(name).find().sort({ _id: 1 }).toArray();
      const recovered = await rows(target);
      expect(recovered).toEqual(await rows(client.db()));
      count += recovered.length;
    }
    for (const name of [
      "products",
      "stocks",
      "customers",
      "suppliers",
      "vouchers",
      "dues",
      "movements",
      "jobs",
    ])
      expect(await target.collection(name).countDocuments()).toBeGreaterThan(0);
    expect(await target.collection("sessions").countDocuments()).toBe(0);
    expect(
      (await target.collection("vouchers").indexes()).some(
        (i) => i.unique && i.key.key,
      ),
    ).toBe(true);
    console.log(
      "Restored documents",
      count,
      "collections",
      (await target.listCollections().toArray()).length,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}, 90000);

test("staff and customer permissions, ownership and expired sessions", async () => {
  await request(app).get("/health/live").expect(200);
  await request(app).get("/health/ready").expect(200);
  const routes = [
    "users",
    "reports",
    "sales",
    "purchases",
    "inventory",
    "job-work",
    "admin/orders",
    "settings",
  ];
  for (const [role, mask] of Object.entries({
    "Super Admin": "11111111",
    Manager: "01111111",
    Accountant: "01111101",
    Salesperson: "00101011",
    "Inventory Manager": "00001101",
    Customer: "00000000",
  })) {
    const agent = await employee(role);
    for (const [i, route] of routes.entries())
      await agent.get("/api/v1/" + route).expect(mask[i] === "1" ? 200 : 403);
    const denied = await agent
      .post("/api/v1/expenses")
      .set("Origin", origin)
      .send({});
    expect(denied.status).toBe(mask[1] === "1" ? 422 : 403);
    const me = (await agent.get("/api/v1/auth/me").expect(200)).body;
    expect(me.hash).toBeUndefined();
    if (role === "Customer") {
      const order = await mongoose.model("Order").collection.insertOne({
        user: new mongoose.Types.ObjectId(),
        status: "Pending",
      });
      expect((await agent.get("/api/v1/orders")).body).toHaveLength(0);
      const response = await post(
        agent,
        "orders/" + order.insertedId + "/cancel",
        {},
      );
      expect([404, 409]).toContain(response.status);
      expect(
        (await mongoose.model("Order").findById(order.insertedId)).status,
      ).toBe("Pending");
    }
    await mongoose
      .model("Session")
      .updateMany({ user: me._id }, { expires: new Date(0) });
    await agent.get("/api/v1/auth/me").expect(401);
    await post(agent, "auth/refresh", {}).expect(401);
  }
}, 90000);

test("deployment configuration and secret-free templates", () => {
  const sample = readFileSync(".env.example", "utf8");
  expect(
    /^(JWT_SECRET|ADMIN_EMAIL|ADMIN_PASSWORD|BACKUP_KEY)=.+$/m.test(
      sample.replaceAll("\r", ""),
    ),
  ).toBe(false);
  expect(sample.includes("@")).toBe(false);
  const checkOrigin = (origin) =>
    spawnSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        "import {cookie} from './src/auth.js';if(!cookie.secure||!cookie.httpOnly||cookie.sameSite!=='strict')process.exit(2)",
      ],
      {
        env: {
          ...process.env,
          NODE_ENV: "production",
          ORIGIN: origin,
          JWT_SECRET: randomUUID(),
          MONGODB_URI: "mongodb://127.0.0.1:27017/testing",
        },
      },
    );
  expect(checkOrigin("https://shop.example.test").status).toBe(0);
  expect(checkOrigin("http://shop.example.test").status).toBe(1);
}, 15000);

test("backup timer is paired with the restricted backup command", () => {
  const timer = readFileSync("../deploy/ath-backup.timer", "utf8");
  const service = readFileSync("../deploy/ath-backup.service", "utf8");
  expect(timer).toContain("OnCalendar=*-*-* 02:00:00 UTC");
  expect(timer).toContain("Unit=ath-backup.service");
  expect(timer).toContain("Persistent=true");
  expect(service).toContain("ExecStart=/usr/bin/node src/recovery.js backup");
  expect(service).toContain("UMask=0077");
  expect(service).not.toContain("restore");
  expect(service).toContain("AssertPathIsMountPoint=/mnt/ath-archive");
  expect(service).toContain("Environment=BACKUP_MIRROR_DIR=/mnt/ath-archive");
  for (const unit of ["api", "web"]) {
    const body = readFileSync("../deploy/ath-" + unit + ".service", "utf8");
    expect(body).toContain("User=ath-" + unit);
    expect(body).toContain("Environment=NODE_ENV=production");
    expect(body).toContain("ProtectSystem=strict");
    expect(body).toContain("OnFailure=ath-alert@" + unit + "_failed.service");
    if (unit === "api")
      expect(body).toContain("ExecStartPre=/usr/bin/node src/production.js");
    else expect(body).toContain("--hostname 127.0.0.1");
  }
  expect(service).toContain("Environment=ATH_RETENTION=enabled");
  expect(service).toContain("OnFailure=ath-alert@backup_failed.service");
  for (const mode of ["probe", "age"]) {
    expect(readFileSync("../deploy/ath-" + mode + ".timer", "utf8")).toContain(
      "Unit=ath-" + mode + ".service",
    );
    expect(
      readFileSync("../deploy/ath-" + mode + ".service", "utf8"),
    ).toContain("src/monitor.js " + mode);
  }
});
test("forty lines paginate with totals retained in both paper sizes", async () => {
  const agent = await employee("Super Admin");
  const voucher = await mongoose.model("Voucher").create({
    type: "sale",
    key: randomUUID(),
    items: Array.from({ length: 40 }, (_, i) => ({
      label:
        "BLUE-" +
        i +
        " heavy-duty commercial tarpaulin with reinforced double-stitched edges, corrosion-resistant eyelets and UV coating 16 x 24 ft",
      quantity: 1,
      subtotal: 10000,
    })),
    total: 400000,
    paid: 300000,
    account: "Cash",
    partyName: "Print fixture",
  });
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  for (const paper of ["a4", "80mm"]) {
    const pdf = await agent
      .get("/api/v1/sales/" + voucher.id + "/pdf?paper=" + paper)
      .expect(200);
    sample("long-" + paper, pdf.body);
    const task = getDocument({ data: new Uint8Array(pdf.body), verbosity: 0 });
    try {
      const file = await task.promise;
      expect(file.numPages).toBeGreaterThan(1);
      let text = "";
      for (let n = 1; n <= file.numPages; n++) {
        const page = await file.getPage(n);
        const items = (await page.getTextContent()).items;
        for (const i of items) {
          expect(i.transform[4] + i.width).toBeLessThanOrEqual(
            page.view[2] + 1,
          );
          expect(i.transform[5]).toBeGreaterThan(paper === "a4" ? 40 : 10);
        }
        const body = items.map((i) => i.str).join(" ");
        text += body;
        if (n === file.numPages) {
          expect(body).toContain("4000.00");
          expect(body).toContain("1000.00");
        }
      }
      expect(text.match(/BLUE-/g)).toHaveLength(40);
    } finally {
      await task.destroy();
    }
  }
}, 30000);
test("origin, cookie flags, input type and authentication throttle", async () => {
  const { cookie } = await import("../src/auth.js");
  expect(cookie).toMatchObject({
    httpOnly: true,
    sameSite: "strict",
    path: "/api/v1",
  });
  const bad = await request(app)
    .post("/api/v1/auth/refresh")
    .set("Origin", "https://other.invalid")
    .send({})
    .expect(403);
  expect(bad.headers["access-control-allow-origin"]).toBeUndefined();
  const r = await post(request(app), "auth/login", {
    email: {},
    password: randomUUID(),
  }).expect(422);
  expect(r.body).not.toHaveProperty("stack");
  for (let i = 0; i < 16; i++) {
    const result = await post(request(app), "auth/login", {});
    if (result.status === 429) return;
    expect(result.status).toBe(422);
  }
  throw Error("Authentication throttle missing");
});
