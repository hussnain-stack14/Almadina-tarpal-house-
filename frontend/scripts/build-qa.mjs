import { spawnSync } from "node:child_process";
const result = spawnSync(
  process.execPath,
  ["node_modules/next/dist/bin/next", "build", "--webpack"],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      ATH_TEST_BUILD: "1",
      API_ORIGIN: "http://127.0.0.1:4391",
    },
  },
);
process.exitCode = result.status ?? 1;
