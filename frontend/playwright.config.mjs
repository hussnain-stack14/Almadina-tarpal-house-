import { defineConfig } from "@playwright/test";
import { randomUUID } from "node:crypto";
process.env.E2E_PASSWORD ??= randomUUID();
export default defineConfig({
  testDir: "./tests",
  use: {
    channel: process.env.CHROME_CHANNEL || "chrome",
    baseURL: "http://localhost:3391",
  },
  workers: 1,
  webServer: [
    {
      command: "node tests/browser-server.js",
      cwd: "../backend",
      url: "http://127.0.0.1:4391/api/v1/public/settings",
      timeout: 180000,
    },
    {
      env: { ATH_TEST_BUILD: "1", API_ORIGIN: "http://127.0.0.1:4391" },
      command: process.env.PUBLIC_DEV
        ? "npm run dev -- --webpack -p 3391"
        : "npm run start -- -p 3391",
      url: "http://localhost:3391",
      timeout: 90000,
    },
  ],
});
