import { test } from "vitest";
import { randomUUID } from "node:crypto";
import request from "supertest";
const origin = "http://localhost:3000";
Object.assign(process.env, {
  MONGODB_URI: "mongodb://localhost/test",
  JWT_SECRET: randomUUID(),
  ORIGIN: origin,
});
const { default: app } = await import("../src/app.js");
test("reject unauthenticated requests before any database query", async () => {
  for (const path of ["users", "audit-logs", "auth/me"])
    await request(app)
      .get("/api/v1/" + path)
      .expect(401);
});
test("reject invalid credentials, unexpected roles and cross-origin mutations", async () => {
  const register = () => request(app).post("/api/v1/auth/register");
  await register().set("Origin", "https://example.org").send({}).expect(403);
  for (const data of [
    { role: "Super Admin" },
    { email: { $ne: null } },
    { password: "short" },
  ]) {
    await register()
      .set("Origin", origin)
      .send({ email: "user@example.org", password: randomUUID(), ...data })
      .expect(422);
  }
});

test("public inquiries have an independent quota and origin is checked before parsing", async () => {
  const submit = () => request(app).post("/api/v1/public/quotations");
  await submit()
    .set("Origin", "https://foreign.invalid")
    .set("Content-Type", "application/json")
    .send("{")
    .expect(403)
    .expect("Cache-Control", "no-store");
  for (let n = 0; n < 10; n++)
    await submit().set("Origin", origin).send({}).expect(422);
  await submit()
    .set("Origin", origin)
    .send({})
    .expect(429)
    .expect("Cache-Control", "no-store");
  await request(app)
    .get("/health/live")
    .expect(200)
    .expect("Cache-Control", "no-store");
  await request(app).get("/api/v1/auth/me").expect(401);
});
