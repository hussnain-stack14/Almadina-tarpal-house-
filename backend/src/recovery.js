import { checkDatabase } from "./production.js";
import { archiveName } from "./monitor.js";
import { readdir, unlink } from "node:fs/promises";
import mongoose from "mongoose";
import {
  randomBytes,
  createCipheriv,
  createDecipheriv,
  randomUUID,
} from "node:crypto";
import { gzipSync, gunzipSync } from "node:zlib";
import { readFile, writeFile, mkdir, rename } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
const { EJSON } = mongoose.mongo.BSON;
const limit = 64 * 1024 * 1024;
const key = (s) => {
  if (!/^[a-f0-9]{64}$/i.test(s || ""))
    throw Error("Missing 32-byte backup key");
  return Buffer.from(s, "hex");
};
async function collections(db) {
  return (await db.listCollections({}, { nameOnly: true }).toArray())
    .filter(
      (c) =>
        c.type === "collection" &&
        c.name !== "sessions" &&
        !c.name.startsWith("system."),
    )
    .map((c) => c.name)
    .sort();
}
function decode(bytes, secret) {
  const d = createDecipheriv("aes-256-gcm", key(secret), bytes.subarray(0, 12));
  d.setAuthTag(bytes.subarray(12, 28));
  const compressed = Buffer.concat([d.update(bytes.subarray(28)), d.final()]);
  return JSON.parse(
    gunzipSync(compressed, { maxOutputLength: limit }).toString(),
  );
}
export async function backup(client, dir, secret) {
  const db = client.db();
  const names = await collections(db);
  if (!names.includes("users") || !names.includes("vouchers"))
    throw Error("Expected application database");
  const data = [];
  const session = client.startSession({ snapshot: true });
  try {
    let size = 0;
    for (const name of names) {
      const collection = db.collection(name);
      const indexes = (await collection.indexes())
        .filter((i) => i.name !== "_id_")
        .map(
          ({
            key,
            name,
            unique,
            sparse,
            expireAfterSeconds,
            partialFilterExpression,
          }) => ({
            key,
            name,
            unique,
            sparse,
            expireAfterSeconds,
            partialFilterExpression,
          }),
        );
      const rows = [];
      for await (const row of collection.find(
        {},
        { session, promoteValues: false },
      )) {
        const json = EJSON.stringify(row, { relaxed: false });
        size += Buffer.byteLength(json);
        if (size > limit) throw Error("Use managed snapshot storage");
        rows.push(json);
      }
      data.push({ name, indexes, rows });
    }
  } finally {
    await session.endSession();
  }
  const payload = Buffer.from(JSON.stringify(data));
  if (payload.length > limit) throw Error("Snapshot too large");
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key(secret), iv);
  const content = Buffer.concat([
    cipher.update(gzipSync(payload)),
    cipher.final(),
  ]);
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const path = join(dir, "ath-" + Date.now() + "-" + randomUUID() + ".ath");
  await writeFile(
    path + ".partial",
    Buffer.concat([iv, cipher.getAuthTag(), content]),
    { flag: "wx", mode: 0o600, flush: true },
  );
  decode(await readFile(path + ".partial"), secret);
  await rename(path + ".partial", path);
  return path;
}
// Only expire this worker's authenticated snapshots. Keep the newest 7,
// the last 30 days and one recovery point per month for a year.
export function expired(names, now = new Date()) {
  const months = new Set();
  const keepSince = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1),
  );
  return names
    .filter((n) => archiveName.test(n))
    .sort()
    .reverse()
    .filter((n, i) => {
      const date = new Date(Number(n.slice(4, 17))),
        month = date.toISOString().slice(0, 7);
      const monthly = date >= keepSince && !months.has(month);
      months.add(month);
      return i >= 7 && !monthly && now - date > 30 * 86400000;
    });
}
export async function retain(dir, secret) {
  const files = await readdir(dir, { withFileTypes: true });
  for (const name of expired(
    files.filter((f) => f.isFile()).map((f) => f.name),
  )) {
    const path = join(dir, name);
    decode(await readFile(path), secret);
    await unlink(path);
  }
}
// The secondary store owns its own retention. Never prune it from this worker.
export async function mirrorArchive(source, dir, secret) {
  const name = basename(source);
  if (!archiveName.test(name)) throw Error("Invalid archive name");
  const destination = join(dir, name);
  const bytes = await readFile(source);
  decode(bytes, secret);
  await writeFile(destination, bytes, { flag: "wx", mode: 0o600, flush: true });
  if (!(await readFile(destination)).equals(bytes))
    throw Error("Replica verification failed");
  return destination;
}
export async function restore(client, path, secret) {
  const snapshot = decode(await readFile(path), secret);
  const target = client.db("ath_recovery_" + randomUUID().replaceAll("-", ""));
  for (const { name, indexes, rows } of snapshot) {
    const c = await target.createCollection(name);
    if (indexes.length) await c.createIndexes(indexes);
    if (rows.length)
      await c.insertMany(rows.map((r) => EJSON.parse(r, { relaxed: false })));
    if ((await c.countDocuments()) !== rows.length)
      throw Error("Count mismatch");
  }
  return target.databaseName;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  const action = process.argv[2];
  let client;
  try {
    const uri =
      action === "backup" ? process.env.BACKUP_URI : process.env.RECOVERY_URI;
    if (process.env.NODE_ENV === "production") {
      checkDatabase(uri);
      if (
        process.env.MONGODB_URI ||
        (process.env.BACKUP_URI && process.env.RECOVERY_URI)
      )
        throw Error("Separate worker credentials required");
      if (action === "backup" && !process.env.BACKUP_MIRROR_DIR)
        throw Error("Missing archive mount");
    }
    client = new mongoose.mongo.MongoClient(uri);

    if (action === "backup") {
      const path = await backup(
        client,
        process.env.BACKUP_DIR,
        process.env.BACKUP_KEY,
      );
      if (process.env.BACKUP_MIRROR_DIR)
        await mirrorArchive(
          path,
          process.env.BACKUP_MIRROR_DIR,
          process.env.BACKUP_KEY,
        );
      console.log(
        JSON.stringify({
          event: "backup_verified",
          archive: basename(path),
          mirrored: Boolean(process.env.BACKUP_MIRROR_DIR),
        }),
      );
      if (process.env.ATH_RETENTION === "enabled")
        await retain(process.env.BACKUP_DIR, process.env.BACKUP_KEY);
    } else if (action === "restore")
      console.log(
        await restore(client, process.argv[3], process.env.BACKUP_KEY),
      );
    else throw Error("Use backup or restore");
  } catch {
    console.error(
      "Recovery operation failed. Verify credentials, archive, storage and capacity.",
    );
    process.exitCode = 1;
  } finally {
    await client?.close();
  }
}
