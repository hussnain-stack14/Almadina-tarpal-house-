import { verifyControls } from "./accessibility";
import { test, expect } from "@playwright/test";
test("account, order and inquiry pages", async ({ page }) => {
  test.setTimeout(90000);
  await page.goto("/login");
  await page.getByLabel("Email").fill("admin@example.test");
  await page.getByLabel("Password").fill(process.env.E2E_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/admin");
  const [product] = await (
    await page.request.get("/api/v1/public/products")
  ).json();
  expect(product).toBeTruthy();
  await page.goto("/products/" + product._id);
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.getByText("Added to cart")).toBeVisible();
  for (const path of [
    "account",
    "account/orders",
    "cart",
    "checkout",
    "custom-order",
    "order-confirmation",
    "products/" + product._id,
    "search",
    "track-order",
    "wholesale",
  ]) {
    await page.goto("/" + path);
    await expect(page.getByText(/Loading|Opening workspace/)).toHaveCount(0);
    await expect(page.locator("main")).toBeVisible();
    await verifyControls(page);
    await expect(
      page.getByText(/Catalog unavailable|Service unavailable/),
    ).toHaveCount(0);
    for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
        .toBeLessThanOrEqual(width);
      if ([375, 1440].includes(width))
        await page.screenshot({
          path:
            "../docs/screenshots/verified/" +
            (path.startsWith("products/") ? "detail" : path.replace("/", "-")) +
            "-" +
            width +
            ".png",
          fullPage: true,
        });
    }
  }
});
