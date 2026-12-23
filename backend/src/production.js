import mongoose from "mongoose";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

export function listenHost(env) {
  if (env.NODE_ENV !== "production") return undefined;
  return env.RENDER === "true" ? "0.0.0.0" : "127.0.0.1";
}

export function checkDatabase(uri) {
  // Parse with the same driver that will open the connection. No network I/O.
  try {
    if (!/^mongodb(?:\+srv)?:\/\/[^/?]+\/[^/?]+(?:\?|$)/.test(uri))
      throw Error();
    const o = new mongoose.mongo.MongoClient(uri).options;
    if (
      !o.credentials?.username ||
      !o.credentials.password ||
      !o.tls ||
      o.rejectUnauthorized === false ||
      o.checkServerIdentity ||
      o.tlsInsecure ||
      o.tlsAllowInvalidCertificates ||
      o.tlsAllowInvalidHostnames ||
      ["admin", "config", "local", "test"].includes(o.dbName) ||
      o.directConnection ||
      o.writeConcern?.w === 0 ||
      o.readPreference.mode !== "primary"
    )
      throw Error();
  } catch {
    throw Error(
      "Require a named, authenticated application database with verified TLS, primary reads and acknowledged writes",
    );
  }
}

export function checkProduction(env) {
  if (env.NODE_ENV !== "production") throw Error("Set NODE_ENV to production");
  checkDatabase(env.MONGODB_URI);
  if (
    !env.JWT_SECRET ||
    env.JWT_SECRET.length < 32 ||
    new Set(env.JWT_SECRET).size < 12 ||
    /change.?me|placeholder|example|replace.?me/i.test(env.JWT_SECRET)
  )
    throw Error("Configure a unique generated JWT_SECRET");
  if (env.NODE_TLS_REJECT_UNAUTHORIZED === "0")
    throw Error("TLS verification must be enabled");
  if (
    env.ADMIN_PASSWORD ||
    env.ADMIN_EMAIL ||
    env.BACKUP_KEY ||
    env.BACKUP_URI ||
    env.RECOVERY_URI
  )
    throw Error("Remove seed and recovery credentials from API environment");
  for (const key of ["ORIGIN", "ALERT_WEBHOOK"]) {
    if (key === "ALERT_WEBHOOK" && !env[key]) continue;
    if (!URL.canParse(env[key])) throw Error("Invalid " + key);
    const url = new URL(env[key]);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.hash ||
      (key === "ORIGIN" && url.origin !== env[key])
    )
      throw Error("Invalid " + key);
  }
}

export function checkTopology(hello) {
  if (
    !(hello.setName || hello.msg === "isdbgrid") ||
    !hello.isWritablePrimary ||
    !hello.logicalSessionTimeoutMinutes ||
    hello.maxWireVersion < 13
  )
    throw Error("Require a writable MongoDB 5+ replica set or sharded cluster");
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  try {
    await import("./config.js");
    checkProduction(process.env);
    if (!process.env.ALERT_WEBHOOK)
      throw Error("Configure ALERT_WEBHOOK before release");
    console.log(
      "Offline API configuration checks passed. Connections and alert delivery still require staging.",
    );
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
