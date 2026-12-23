import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
if (!process.env.E2E_PASSWORD) throw Error("Playwright only");
const binary = existsSync("mongod7.exe")
  ? { systemBinary: resolve("mongod7.exe"), version: "7.0.14" }
  : {};
const db = await MongoMemoryReplSet.create({ binary, replSet: { count: 1 } });
Object.assign(process.env, {
  ORIGIN: "http://localhost:3391",
  JWT_SECRET: randomUUID(),
  MONGODB_URI: db.getUri(),
});
const { default: app } = await import("../src/app.js");
await mongoose.connect(db.getUri());
await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
await mongoose.model("User").create({
  email: "admin@example.test",
  hash: await bcrypt.hash(process.env.E2E_PASSWORD, 12),
  role: "Super Admin",
});
if (process.env.AUDIT_FILE)
  (await import("node:fs")).writeFileSync(
    process.env.AUDIT_FILE,
    JSON.stringify(db.getUri()),
    { flag: "wx", mode: 0o600 },
  );
if (process.env.ATH_VOLUME === "1")
  await (await import("./volume.js")).seedVolume(db.getUri());
const server = app.listen(4391, "127.0.0.1");
process.on("SIGTERM", async () => {
  server.close();
  await mongoose.disconnect();
  await db.stop();
});
