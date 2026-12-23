import { expect, test } from "vitest";
import { randomUUID } from "node:crypto";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import request from "supertest";
import { seedVolume } from "./volume.js";

test("mixed postings and reports on the volume fixture", async () => {
  const db = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  try {
    const origin = "http://localhost:3391";
    Object.assign(process.env, {
      ORIGIN: origin,
      JWT_SECRET: randomUUID(),
      MONGODB_URI: db.getUri(),
    });
    const app = (await import("../src/app.js")).default;
    await mongoose.connect(db.getUri());
    await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
    await seedVolume(db.getUri());
    const post = (client, path, data) =>
      client
        .post("/api/v1/" + path)
        .set("Origin", origin)
        .send(data);
    const clients = await Promise.all(
      [
        "Salesperson",
        "Salesperson",
        "Manager",
        "Manager",
        "Accountant",
        "Accountant",
      ].map(async (role) => {
        const password = randomUUID(),
          email = randomUUID() + "@example.test";
        await mongoose
          .model("User")
          .create({ email, role, hash: await bcrypt.hash(password, 12) });
        const c = request.agent(app);
        await post(c, "auth/login", { email, password }).expect(200);
        return c;
      }),
    );
    const id = async (name) =>
      String((await mongoose.model(name).findOne())._id);
    const product = await id("Product"),
      warehouse = await id("Warehouse"),
      customer = await id("Customer"),
      supplier = await id("Supplier");
    const times = [],
      rounds = 10;
    for (let r = 0; r < rounds; r++) {
      await Promise.all(
        clients.map(async (c, i) => {
          const start = Date.now();
          if (i >= 4)
            await c
              .get("/api/v1/" + (i === 4 ? "dashboard" : "reports"))
              .expect(200);
          else
            await post(c, i < 2 ? "sales" : "purchases", {
              key: randomUUID(),
              notes: "Local QA",
              quantity: 1,
              paid: 0,
              product,
              warehouse,
              ...(i < 2
                ? { party: customer }
                : { party: supplier, rate: 100000 }),
            }).expect(201);
          times.push(Date.now() - start);
        }),
      );
    }
    const expected = 20000 + 4 * rounds;
    for (const name of ["Voucher", "Movement", "Due"])
      expect(await mongoose.model(name).countDocuments()).toBe(expected);
    expect(
      await mongoose.model("Stock").findOne({ product, warehouse }),
    ).toMatchObject({ quantity: 10, value: 1000000 });
    for (const route of ["reports", "dashboard"]) {
      const result = (await clients[4].get("/api/v1/" + route).expect(200))
        .body;
      expect(result.gross).toBe(1000000000 + 2 * rounds * 50000);
      expect(
        result.rows.reduce((sum, row) => sum + row.debit - row.credit, 0),
      ).toBe(0);
    }
    times.sort((a, b) => a - b);
    console.log(
      "Concurrent requests",
      times.length,
      "p95 ms",
      times[Math.ceil(times.length * 0.95) - 1],
    );
  } finally {
    await mongoose.disconnect();
    await db.stop();
  }
}, 180000);
