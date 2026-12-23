import { test, expect } from "@playwright/test";
import { verifyControls } from "./accessibility";
test("public directory, zoom, inquiries and responsive navigation", async ({
  page,
}) => {
  test.setTimeout(140000);
  const button = (name) => page.getByRole("button", { name, exact: true });
  for (const path of [
    "about",
    "categories",
    "policies",
    "contact",
    "missing-page",
    "",
  ]) {
    await page.goto("/" + path);
    await page.evaluate(() => document.fonts.ready);
    for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await verifyControls(page);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        path + width,
      ).toBeLessThanOrEqual(width);
      if ([375, 1440].includes(width)) {
        await page.evaluate(async () => {
          for (const i of document.images) i.loading = "eager";
          await Promise.all([...document.images].map((i) => i.decode()));
        });
        await page.waitForTimeout(1100);
        await page.screenshot({
          fullPage: true,
          path:
            "../docs/screenshots/verified/" +
            (path === "categories" ? "directory" : path || "home") +
            "-" +
            width +
            ".png",
          animations: "disabled",
        });
      }
    }
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".scene img")).toHaveCSS("animation-name", "none");
  await button("Categories").focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(page.locator(".fly")).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await button("Categories").click();
  await page.locator(".fly a").first().click();
  await page.locator(".tile").first().click();
  await expect(page.locator(".side select").first()).not.toHaveValue("");
  await page.getByLabel("Sort products").selectOption("high");
  await page.locator(".swatch").first().hover();
  await expect(page.locator(".swatch img").first()).not.toHaveCSS(
    "transform",
    "none",
  );
  await page.locator(".swatch").first().click();
  await button("Image 2").click();
  await button("Enlarge image").click();
  await button("Toggle zoom").click();
  await expect(page.locator(".zoomed")).toBeVisible();
  await page.keyboard.press("Escape");
  await page
    .locator(".detail")
    .getByText(/Request quote/)
    .click();
  await expect(page.getByLabel("Product inquiry")).not.toHaveValue(
    "General inquiry",
  );
  await page.setViewportSize({ width: 375, height: 820 });
  await button("Open menu").click();
  await page.getByRole("dialog").getByText("Contact").click();
  await expect(
    page.getByRole("heading", { name: "Contact us", level: 1 }),
  ).toBeVisible();
  await page.getByLabel("Name", { exact: true }).fill("Test buyer");
  await page.getByLabel("Phone").fill("123456");
  await page.getByLabel("Product inquiry").selectOption("Custom size");
  await page.locator("textarea").fill("Road cover");
  await button("Send request").click();
  await expect(page.getByText(/Request received/)).toBeVisible();
  await page.goto("/products");
  await button("Filters").click();
  await page.getByRole("dialog").getByLabel("Material").selectOption("PE");
  await page.getByRole("button", { name: /Show results/ }).click();
  await expect(page.locator("article").first()).toBeVisible();
});

test("About banner serves a detailed desktop and mobile crop", async ({
  browser,
}) => {
  test.setTimeout(90000);
  for (const [width, scale] of [
    [1536, 1.25],
    [390, 2],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height: 870 },
      deviceScaleFactor: scale,
    });
    try {
      await page.goto("/about");
      const banner = page.locator(".panoramic img");
      const info = await banner.evaluate(async (img) => {
        await img.decode();
        const bitmap = await createImageBitmap(img);
        const result = [
          bitmap.width,
          Math.max(img.clientWidth, 3 * img.clientHeight) * devicePixelRatio,
        ];
        bitmap.close();
        return result;
      });
      expect(info[0]).toBeGreaterThanOrEqual(info[1]);
      await page.screenshot({
        path: "../docs/screenshots/about-" + width + ".png",
      });
    } finally {
      await page.close();
    }
  }
});
