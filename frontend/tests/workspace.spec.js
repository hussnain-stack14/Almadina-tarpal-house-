import { verifyControls } from "./accessibility";
import { test, expect } from "@playwright/test";
test("responsive admin workflows", async ({ page }) => {
  test.setTimeout(120000);
  const click = (name) =>
    page
      .getByRole("button", { name, exact: true })
      .first()
      .click({ timeout: 6000 });
  await page.goto("/login");
  await page.getByLabel("Email").fill("admin@example.test");
  await page.getByLabel("Password").fill(process.env.E2E_PASSWORD);
  await click("Sign in");
  await expect(page.getByText("Recent transactions")).toBeVisible();
  for (const [section, action] of [
    ["Dashboard"],
    ["Categories"],
    ["Customers"],
    ["Suppliers"],
    ["Reports"],
    ["Settings"],
    ["Website Management"],
    ["Products", "+ Add Product"],
    ["Sales", "New Sale"],
    ["Purchases", "New Purchase"],
    ["Cash Received", "Receive Payment"],
    ["Payments Made", "Pay Supplier"],
    ["Stock Management", "Adjust Stock"],
    ["Material Sent & Received"],
    ["Cashbook"],
    ["Expenses"],
    ["Quotations"],
    ["Orders"],
  ]) {
    await page.setViewportSize({ width: 375, height: 900 });
    await click("Open menu");
    await click(section);
    await expect(page.locator("main h2").first()).toHaveText(section);
    await expect(page.locator("main").getByText(/Loading/)).toHaveCount(0);
    await page.screenshot({
      path: "../docs/screenshots/verified/" + section + "-375.png",
      fullPage: true,
    });
    if (action) {
      await click(action);
      await expect(page.locator("dialog")).toBeVisible();
    }
    await expect(page.locator("main").getByText(/Loading/)).toHaveCount(0);
    await expect(page.locator("main").getByText(/Retry/)).toHaveCount(0);
    await verifyControls(page);
    for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() => document.fonts.ready);
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth), {
          message: section,
          timeout: 2500,
        })
        .toBeLessThanOrEqual(width);
      if (action)
        expect(
          await page
            .locator("dialog")
            .evaluate((d) => d.scrollWidth <= d.clientWidth),
          section,
        ).toBeTruthy();
      if (width === 1440)
        await page.screenshot({
          path: "../docs/screenshots/verified/" + section + "-1440.png",
          fullPage: true,
        });
      if (
        [320, 1440].includes(width) &&
        ["Sales", "Products", "Dashboard"].includes(section)
      )
        await page.screenshot({
          path: "../docs/screenshots/" + section + "-" + width + ".png",
        });
    }
    if (action) await click("Close");
  }
});
