import { test, expect } from "@playwright/test";
test("dashboard summary, navigation and shortcuts", async ({ page }) => {
  test.setTimeout(60000);
  await page.goto("/login");
  await page.getByLabel("Email").fill("admin@example.test");
  await page.getByLabel("Password").fill(process.env.E2E_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator(".balances .metric")).toHaveCount(6);
  await page.locator(".overview img").evaluate((i) => i.decode());
  if (process.env.ATH_VOLUME)
    await expect(page.locator(".recharts-surface").first()).toBeVisible();
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 960 });
    await page.evaluate(() => document.fonts.ready);
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(width);
    if (process.env.ATH_VOLUME) {
      await expect(
        page.locator(".recharts-bar-rectangle path").first(),
      ).toBeVisible();
      await expect
        .poll(() =>
          page
            .locator(".trading .recharts-wrapper > svg")
            .first()
            .evaluate((el) => el.getBoundingClientRect().width),
        )
        .toBeGreaterThan(180);
      await page.screenshot({
        fullPage: true,
        path: "../docs/screenshots/admin-overview-" + width + ".png",
      });
    }
  }
  const press = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await press("Toggle sidebar");
  await expect(page.locator(".office")).toHaveClass(/mini/);
  await press("Toggle sidebar");
  for (const action of [
    "New Sale",
    "New Purchase",
    "Receive Payment",
    "Pay Supplier",
  ]) {
    await page
      .locator(".overview")
      .getByRole("button", { name: action })
      .click();
    await expect(page.locator("dialog"), action).toBeVisible({
      timeout: 20000,
    });
    await press("Close");
    await press("Dashboard");
  }
});
