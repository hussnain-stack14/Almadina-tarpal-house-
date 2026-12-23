import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, basename } from "node:path";
const max = 16 * 1024 * 1024;
const rules = [
  ["database URL", /mongodb(?:\+srv)?:\/\/[^/\s:@]+:[^/\s@]+@/i],
  ["private key", /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/],
  [
    "access token",
    /\b(?:gh[pousr]_[\w]{30,}|github_pat_[\w]{50,}|AKIA[A-Z0-9]{16}|sk-[A-Za-z0-9_-]{35,}|eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{15,})/,
  ],
  [
    "credential assignment",
    /(?:^|\s)(?:JWT_SECRET|BACKUP_KEY|ADMIN_PASSWORD|DATABASE_PASSWORD|API_KEY|WEBHOOK_URL|ALERT_WEBHOOK|AUTH_TOKEN)[ \t]*=[ \t]*["']?(?!\s|["']|\$|process\.env|randomUUID\(|randomBytes\()[^"'\s;,]{6,}/im,
  ],
  [
    "literal password",
    /(?:^|[,{\s])(?:["'](?:password|jwt_secret|api_key|backup_key|client_secret)["']|(?:password|jwt_secret|api_key|backup_key|client_secret))\s*[:=]\s*["'][^"'\s]{8,}["']/im,
  ],
];
let checked = 0,
  objects = 0,
  alerts = 0,
  excluded = 0;
function flag(path, reason) {
  alerts++;
  console.error(JSON.stringify({ path, reason }));
}
function inspect(file, b) {
  if (b.includes(0)) return;
  checked++;
  const text = b.toString();
  for (const [reason, pattern] of rules)
    if (pattern.test(text)) flag(file, reason);
  if (basename(file) === ".env.example") {
    for (const line of text.split(/\r?\n/)) {
      if (!line.trim() || line.trim().startsWith("#")) continue;
      if (
        !/^(?:[A-Z0-9_]+=|MONGODB_URI=mongodb:\/\/127\.0\.0\.1:27017\/almadina\?replicaSet=rs0|ORIGIN=http:\/\/localhost:3000|PORT=4000|API_ORIGIN=http:\/\/127\.0\.0\.1:4000|TRUST_LOCAL_PROXY=false)$/.test(
          line,
        )
      )
        flag(file, "unexpected template value");
    }
  }
}
const git = (...args) => {
  const result = spawnSync("git", args, { maxBuffer: 128 * 1024 * 1024 });
  if (result.status !== 0) throw Error("Git read failed");
  return result.stdout;
};
const repo = existsSync(".git");
function walk(dir) {
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    const f = join(dir, item.name);
    if (item.isDirectory()) {
      if (
        ![
          ".git",
          "node_modules",
          ".next",
          ".next-qa",
          "test-results",
          ".local-db",
          "backups",
        ].includes(item.name)
      )
        walk(f);
    } else if (item.isFile()) {
      if (
        /\.env(?:\.|$)/i.test(item.name) &&
        item.name !== ".env.example" &&
        repo &&
        spawnSync("git", ["check-ignore", "-q", "--", f]).status === 0
      ) {
        excluded++;
        continue;
      }
      if (
        !repo &&
        /\.env(?:\.|$)/i.test(item.name) &&
        item.name !== ".env.example"
      ) {
        excluded++;
        continue;
      }
      if (statSync(f).size > max) {
        if (!/\.(exe|png|pdf|ath|log)$/i.test(f))
          flag(f, "oversized file needs manual review");
        continue;
      }
      inspect(f, readFileSync(f));
    }
  }
}
walk(".");
if (repo) {
  if (git("rev-parse", "--is-shallow-repository").toString().trim() === "true")
    flag("history", "incomplete shallow clone");
  const paths = git("ls-files", "-z").toString().split("\0");
  for (const path of paths)
    if (
      /\.env(?:\.|$)/i.test(basename(path)) &&
      basename(path) !== ".env.example"
    )
      flag(path, "tracked environment file");
  for (const path of paths)
    if (/\.(pem|key|p12|pfx|ath)$/i.test(path))
      flag(path, "tracked private key or backup");
  const ids = git("rev-list", "--objects", "--all", "--no-object-names")
    .toString()
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const list = spawnSync("git", ["cat-file", "--batch-check"], {
    input: ids.join("\n") + "\n",
    maxBuffer: 128 * 1024 * 1024,
  });
  if (list.status !== 0) throw Error("History inventory failed");
  for (const row of list.stdout.toString().trim().split("\n")) {
    const [hash, type, size] = row.split(" ");
    if (!["blob", "tag", "commit"].includes(type)) continue;
    if (Number(size) > max) {
      flag(hash, "large Git object needs manual review");
      continue;
    }
    inspect(hash, git("cat-file", type, hash));
    objects++;
  }
} else if (process.argv.includes("--require-history"))
  flag("history", "no Git metadata");
console.log(
  JSON.stringify({
    checked,
    objects,
    excluded,
    historyAvailable: repo,
    alerts,
  }),
);
if (alerts) process.exitCode = 1;
