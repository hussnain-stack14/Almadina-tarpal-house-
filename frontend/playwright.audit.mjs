import config from "./playwright.config.mjs";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.env.AUDIT_FILE ??= join(tmpdir(), "ath-" + randomUUID() + ".json");
export default { ...config, testDir: "./audit" };
