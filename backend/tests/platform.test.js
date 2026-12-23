import { test, expect } from "vitest";
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  copyFileSync,
  rmSync,
  existsSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import { spawnSync, execFileSync } from "node:child_process";
import { expired } from "../src/recovery.js";
import { probe, notify, verifyAge } from "../src/monitor.js";
import { createServer, request } from "node:https";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import mongoose from "mongoose";

test("scan previous revisions without printing fixture secrets and check ignore rules", () => {
  const cwd = mkdtempSync(join(tmpdir(), "ath-history-"));
  try {
    const git = (...args) => execFileSync("git", args, { cwd, stdio: "pipe" });
    const run = () =>
      spawnSync(
        process.execPath,
        [resolve("../scripts/check-secrets.mjs"), "--require-history"],
        { cwd, encoding: "utf8" },
      );
    git("init", "-q");
    copyFileSync("../.gitignore", join(cwd, ".gitignore"));
    for (const name of [
      ".env",
      "backend/.env.local",
      "frontend/.env.production",
      "deploy/monitor.env",
      "deploy/backup.env",
      "server.key",
    ])
      git("check-ignore", name);
    expect(
      spawnSync("git", ["check-ignore", "backend/.env.example"], { cwd })
        .status,
    ).toBe(1);
    const save = () => {
      git("add", "-A");
      git(
        "-c",
        "user.name=QA",
        "-c",
        "user.email=test@example.invalid",
        "-c",
        "commit.gpgsign=false",
        "commit",
        "-qm",
        "fixture",
      );
    };
    save();
    expect(run().status).toBe(0);
    const fake = randomUUID();
    writeFileSync(join(cwd, "sample.txt"), "JWT_SECRET=" + fake);
    save();
    writeFileSync(join(cwd, "sample.txt"), "removed");
    save();
    const result = run();
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("credential assignment");
    expect(result.stderr).not.toContain(fake);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}, 30000);
test("backup policy, heartbeat and redacted alerts", async () => {
  const now = new Date("2026-10-01T00:00:00Z");
  const files = Array.from(
    { length: 400 },
    (_, i) => "ath-" + (now - i * 86400000) + "-" + randomUUID() + ".ath",
  );
  const remove = expired([...files, "other.ath", "partial.ath.partial"], now);
  expect(remove).toContain(files[399]);
  expect(remove).not.toContain(files[3]);
  expect(remove).not.toContain("other.ath");
  expect(remove).not.toContain(files[31]);
  expect(remove).toContain(files[32]);
  const dir = mkdtempSync(join(tmpdir(), "ath-age-"));
  try {
    await expect(verifyAge(dir)).rejects.toThrow();
    writeFileSync(
      join(
        dir,
        "ath-" + (Date.now() - 30 * 3600000) + "-" + randomUUID() + ".ath",
      ),
      Buffer.alloc(100),
    );
    await expect(verifyAge(dir)).rejects.toThrow("Stale backup");
    writeFileSync(
      join(dir, "ath-" + Date.now() + "-" + randomUUID() + ".ath"),
      Buffer.alloc(100),
    );
    await verifyAge(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  let payload;
  await expect(
    notify(
      "backup_failed",
      "https://example.invalid/alert",
      async (_, opts) => {
        payload = JSON.parse(opts.body);
        return { ok: true };
      },
    ),
  ).resolves.toBe(true);
  expect(Object.keys(payload).sort()).toEqual(["at", "event", "service"]);
  await expect(
    notify("api_failed", "http://example.invalid"),
  ).rejects.toThrow();
  await probe(
    "https://example.invalid",
    async (url) =>
      new Response(
        url.pathname === "/" ? "Almadina" : JSON.stringify({ status: "ok" }),
      ),
  );
  await expect(
    probe(
      "https://example.invalid",
      async () => new Response("", { status: 503 }),
    ),
  ).rejects.toThrow();
});
test("loopback HTTPS staging with real secure cookies and disposable database", async () => {
  const dir = mkdtempSync(join(tmpdir(), "ath-tls-"));
  const openssl = "C:/Program Files/Git/usr/bin/openssl.exe";
  const db = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  let server;
  try {
    execFileSync(
      existsSync(openssl) ? openssl : "openssl",
      [
        "req",
        "-x509",
        "-newkey",
        "rsa:2048",
        "-nodes",
        "-days",
        "1",
        "-subj",
        "/CN=localhost",
        "-addext",
        "subjectAltName=IP:127.0.0.1",
        "-keyout",
        "test.key",
        "-out",
        "test.crt",
      ],
      { cwd: dir, stdio: "pipe" },
    );
    const cert = readFileSync(join(dir, "test.crt"));
    server = createServer({ cert, key: readFileSync(join(dir, "test.key")) });
    await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
    const origin = "https://127.0.0.1:" + server.address().port;
    Object.assign(process.env, {
      MONGODB_URI: db.getUri(),
      JWT_SECRET: randomUUID(),
      ORIGIN: origin,
      NODE_ENV: "production",
      ALERT_WEBHOOK: "",
    });
    const app = (await import("../src/app.js")).default;
    server.on("request", app);
    const send = (path, body, headers = {}) =>
      new Promise((ok, fail) => {
        const r = request(
          origin + path,
          {
            ca: cert,
            method: body ? "POST" : "GET",
            headers: {
              Origin: origin,
              "Content-Type": "application/json",
              ...headers,
            },
          },
          (response) => {
            response.resume();
            response.on("end", () => ok(response));
          },
        );
        r.on("error", fail);
        r.end(body ? JSON.stringify(body) : undefined);
      });
    expect((await send("/health/ready")).statusCode).toBe(503);
    await mongoose.connect(db.getUri());
    await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
    for (const path of ["/health/live", "/health/ready"])
      expect((await send(path)).statusCode).toBe(200);
    const user = { email: "staging@example.invalid", password: randomUUID() };
    expect((await send("/api/v1/auth/register", user)).statusCode).toBe(201);
    const login = await send("/api/v1/auth/login", user);
    expect(login.statusCode).toBe(200);
    expect(login.headers["x-content-type-options"]).toBe("nosniff");
    expect(login.headers["x-request-id"]).toBeTruthy();
    const cookies = login.headers["set-cookie"];
    for (const value of cookies)
      expect(
        ["Secure", "HttpOnly", "SameSite=Strict"].every((v) =>
          value.includes(v),
        ),
      ).toBe(true);
    const Cookie = cookies.map((c) => c.split(";")[0]).join("; ");
    expect((await send("/api/v1/auth/me", null, { Cookie })).statusCode).toBe(
      200,
    );
    const bad = await send(
      "/api/v1/auth/refresh",
      {},
      { Cookie, Origin: "https://foreign.invalid" },
    );
    expect(bad.statusCode).toBe(403);
    expect(bad.headers["access-control-allow-origin"]).toBeUndefined();
  } finally {
    server?.close();
    await mongoose.disconnect();
    await db.stop();
    rmSync(dir, { recursive: true, force: true });
  }
}, 120000);
