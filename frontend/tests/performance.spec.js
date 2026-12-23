import { test, expect } from "@playwright/test";
import { writeFileSync } from "node:fs";
test("measure home, dashboard and API", async ({ page }) => {
  test.setTimeout(180000);
  const result = {};
  await page.goto("/login");
  await page.getByLabel("Email").fill("admin@example.test");
  await page.getByLabel("Password").fill(process.env.E2E_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Recent transactions")).toBeVisible();
  for (const [path, label] of [
    ["/", "Explore products"],
    ["/admin", "Recent transactions"],
  ]) {
    const runs = [];
    for (let i = 0; i < (process.env.ATH_VOLUME ? 7 : 3); i++) {
      await page.goto(path);
      await expect(
        page.getByText(label, { exact: true }).first(),
      ).toBeVisible();
      await expect(page.getByText(/Loading catalog/)).toHaveCount(0);
      if (process.env.ATH_VOLUME && path === "/admin")
        await expect(page.locator(".recharts-surface").first()).toBeVisible();
      runs.push(
        await page.evaluate(async () => {
          await Promise.all(
            [...document.images]
              .filter((i) => i.loading !== "lazy")
              .map((i) => i.decode()),
          );
          const resources = performance.getEntriesByType("resource");
          const total = (regex) =>
            resources
              .filter((x) => regex.test(x.name))
              .reduce((n, x) => n + x.encodedBodySize, 0);
          return {
            readyMs: Math.round(performance.now()),
            imageBytes: total(/tarp|_next\/image/),
            jsBytes: total(/\.js($|\?)/),
            timing: resources
              .filter(
                (x) =>
                  x.name.includes("/api/v1/") || x.name.includes("_next/image"),
              )
              .map((x) => [
                new URL(x.name).pathname,
                Math.round(x.startTime),
                Math.round(x.duration),
              ]),
            requests: resources.filter((x) => x.name.includes("/api/v1/"))
              .length,
          };
        }),
      );
    }
    result[path] = runs;
  }
  if (process.env.ATH_VOLUME) {
    await page.goto("/");
    await expect(page.locator("article .swatch")).toHaveCount(6);
    await page.getByRole("button", { name: /Show more products/ }).click();
    await expect(page.locator("article .swatch")).toHaveCount(18);
  }
  for (const path of ["public/products", "dashboard", "reports", "inventory"]) {
    const times = [];
    for (let i = 0; i < 5; i++) {
      const t = Date.now();
      const r = await page.request.get("/api/v1/" + path);
      expect(r.status()).toBe(200);
      await r.body();
      times.push(Date.now() - t);
    }
    result[path] = times;
  }
  if (process.env.ATH_VOLUME === "1") {
    const endpoints = [
      "dashboard",
      "inventory",
      "public/products",
      "reports",
      "dashboard",
      "auth/me",
    ];
    const samples = [],
      start = Date.now();
    await Promise.all(
      Array.from({ length: 12 }, async (_, worker) => {
        for (let i = 0; i < 10; i++) {
          const endpoint = endpoints[(worker + i) % endpoints.length];
          const t = Date.now();
          const r = await page.request.get("/api/v1/" + endpoint);
          expect(r.status()).toBe(200);
          const data = await r.json();
          if (endpoint === "dashboard" || endpoint === "reports")
            expect(data.gross).toBe(1000000000);
          if (endpoint === "inventory") expect(data.length).toBe(1000);
          samples.push({ endpoint, ms: Date.now() - t });
        }
      }),
    );
    result.load = { elapsed: Date.now() - start, samples };
  }
  console.log("measured", result.load?.samples.length);
  writeFileSync(
    "../docs/" +
      (process.env.ATH_VOLUME
        ? process.env.BASELINE
          ? "volume-before"
          : "volume-after"
        : process.env.BASELINE
          ? "baseline"
          : "measured") +
      ".json",
    JSON.stringify(result, null, 2),
  );
});
