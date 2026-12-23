import { test, expect } from "vitest";
import {
  checkDatabase,
  checkProduction,
  checkTopology,
  listenHost,
} from "../src/production.js";
import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
const secret = randomBytes(32).toString("hex");
test("only Render production binds publicly", () => {
  const production = { NODE_ENV: "production" };
  expect(listenHost(production)).toBe("127.0.0.1");
  expect(listenHost({ ...production, RENDER: "true" })).toBe("0.0.0.0");
  expect(listenHost({ NODE_ENV: "development" })).toBeUndefined();
});
const base =
  "mongodb+srv://" +
  ["service", secret].join(":") +
  "@cluster.example.invalid/";
const env = {
  NODE_ENV: "production",
  MONGODB_URI: base + "shop",
  JWT_SECRET: randomBytes(48).toString("hex"),
  ORIGIN: "https://shop.example.invalid",
  ALERT_WEBHOOK: "https://alerts.example.invalid/test",
};
test("production requires verified TLS and a separate named database", () => {
  checkProduction(env);
  for (const uri of [
    base,
    base + "admin",
    "mongodb://127.0.0.1/shop",
    ...[
      "tls=false",
      "tlsInsecure=true",
      "tlsAllowInvalidCertificates=true",
      "tlsAllowInvalidHostnames=true",
      "readPreference=secondary",
      "w=0",
    ].map((q) => base + "shop?" + q),
  ]) {
    expect(() => checkDatabase(uri)).toThrow(/verified TLS/);
  }
  for (const overrides of [
    { NODE_TLS_REJECT_UNAUTHORIZED: "0" },
    { JWT_SECRET: "z".repeat(64) },
    { ORIGIN: "http://shop.example.invalid" },
    { ADMIN_PASSWORD: secret },
    { BACKUP_KEY: secret },
    { ALERT_WEBHOOK: "http://alerts.example.invalid" },
  ])
    expect(() => checkProduction({ ...env, ...overrides })).toThrow();
});
test("offline release checks fail closed without printing values", () => {
  const run = (overrides) =>
    spawnSync(process.execPath, ["src/production.js"], {
      timeout: 10000,
      encoding: "utf8",
      env: { SystemRoot: process.env.SystemRoot || "", ...env, ...overrides },
    });
  expect(run({}).status).toBe(0);
  for (const overrides of [
    { MONGODB_URI: base + "shop?tls=false" },
    { ALERT_WEBHOOK: "" },
    { PORT: "65536" },
    { ORIGIN: secret },
  ]) {
    const result = run(overrides);
    expect(result.status).toBe(1);
    expect(result.stderr).not.toContain(secret);
  }
}, 60000);
test("standalone or read-only topologies are refused", () => {
  const hello = {
    isWritablePrimary: true,
    logicalSessionTimeoutMinutes: 30,
    maxWireVersion: 21,
  };
  expect(() => checkTopology(hello)).toThrow();
  expect(() =>
    checkTopology({ ...hello, setName: "rs", isWritablePrimary: false }),
  ).toThrow();
  checkTopology({ ...hello, setName: "rs" });
  checkTopology({ ...hello, msg: "isdbgrid" });
});
