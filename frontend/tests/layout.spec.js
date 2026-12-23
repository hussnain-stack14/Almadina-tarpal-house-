import { verifyControls } from "./accessibility";
import { test, expect } from "@playwright/test";
for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
  test("public layout " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of [
      "/",
      "/login",
      "/register",
      "/products",
      "/quotation",
    ]) {
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      await verifyControls(page);
      await expect(page.getByText(/Loading catalog/)).toHaveCount(0);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      if (width === 375 || width === 1440)
        await page.screenshot({
          path:
            "../docs/screenshots/verified/" +
            (path === "/products" ? "catalog" : path.slice(1) || "home") +
            "-" +
            width +
            ".png",
          fullPage: true,
        });
      if (path === "/")
        await page.screenshot({
          path: "../docs/screenshots/home-" + width + ".png",
          fullPage: true,
        });
    }
  });
}
