import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { readdir, stat } from "node:fs/promises";
import { join } from "node:path";
export const archiveName = /^ath-\d{13}-[a-f0-9-]{36}\.ath$/;
export async function notify(
  event,
  url = process.env.ALERT_WEBHOOK,
  send = fetch,
) {
  const payload = { service: "almadina", event, at: new Date().toISOString() };
  console.error(JSON.stringify(payload));
  if (!url) return false;
  if (new URL(url).protocol !== "https:") throw Error("HTTPS required");
  const response = await send(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
    redirect: "error",
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw Error("Notification failed");
  return true;
}
export async function probe(base, request = fetch) {
  if (!base || new URL(base).protocol !== "https:")
    throw Error("HTTPS required");
  for (const path of ["/health/live", "/health/ready", "/"]) {
    const r = await request(new URL(path, base), {
      signal: AbortSignal.timeout(8000),
      redirect: "error",
    });
    if (!r.ok) throw Error("Service unavailable");
    if (path === "/") {
      if (!(await r.text()).includes("Almadina"))
        throw Error("Store unavailable");
    } else if ((await r.json()).status !== "ok")
      throw Error("Health check failed");
  }
}
export async function verifyAge(dir) {
  const archives = (await readdir(dir, { withFileTypes: true }))
    .filter((f) => f.isFile() && archiveName.test(f.name))
    .map((f) => f.name)
    .sort();
  const recent = archives.at(-1);
  if (!recent) throw Error("No archive");
  const info = await stat(join(dir, recent));
  const stamp = Number(recent.slice(4, 17));
  const now = Date.now();
  if (
    info.size < 29 ||
    stamp > now + 300000 ||
    info.mtimeMs > now + 300000 ||
    now - Math.min(stamp, info.mtimeMs) > 26 * 3600000
  )
    throw Error("Stale backup");
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  const action = process.argv[2];
  try {
    if (action === "probe") await probe(process.env.MONITOR_ORIGIN);
    else if (action === "age") {
      await verifyAge(process.env.BACKUP_DIR);
      if (process.env.BACKUP_MIRROR_DIR)
        await verifyAge(process.env.BACKUP_MIRROR_DIR);
    } else if (
      !["backup_failed", "api_failed", "web_failed"].includes(action) ||
      !(await notify(action))
    )
      throw Error("Notification configuration missing");
  } catch {
    if (["probe", "age"].includes(action))
      await notify(action + "_failed").catch(() =>
        console.error("Notification failed"),
      );
    process.exitCode = 1;
  }
}
