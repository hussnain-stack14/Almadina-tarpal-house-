import { test, expect } from "@playwright/test";
const greeting =
  "Assalamualaikum, I would like to know more about your tarpaulin products.";
const number = "923061920877";
const item = {
  _id: "123456781234567812345678",
  name: "Cover & sheet #1",
  variant: "12 × 10 ft",
  material: "PVC + PE",
  unit: "piece",
  sku: "QA",
  price: 7500,
};
for (const width of [375, 1440]) {
  test("WhatsApp contacts " + width, async ({ page, context }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width, height: 900 });
    let phone = "";
    await page.route("**/api/v1/public/settings", (route) =>
      route.fulfill({ json: { whatsapp: phone, enabled: true, delivery: 0 } }),
    );
    await page.route("**/api/v1/public/products", (route) =>
      route.fulfill({ json: [item] }),
    );
    await page.addInitScript(
      (id) => localStorage.setItem("cart", JSON.stringify({ [id]: 1 })),
      item._id,
    );
    await context.route("https://wa.me/**", (r) =>
      r.fulfill({ body: "test only", contentType: "text/plain" }),
    );
    const float = page.getByRole("link", { name: "Chat with us on WhatsApp" });
    for (const route of [
      "",
      "contact",
      "custom-order",
      "wholesale",
      "quotation",
      "cart",
      "checkout",
      "products/" + item._id,
      "login",
      "register",
      "about",
      "categories",
      "products",
      "search",
      "track-order",
      "order-confirmation",
      "account/orders",
      "account",
      "policies",
      "404-test",
    ]) {
      await page.goto("/" + route);
      await expect(float).toBeVisible();
      await expect(float).toHaveAttribute(
        "href",
        "https://wa.me/" + number + "?text=" + encodeURIComponent(greeting),
      );
      if (!route) {
        await float.focus();
        await expect(page.locator(".waHint")).toBeVisible();
        await page.screenshot({
          path: "../docs/screenshots/whatsapp-" + width + ".png",
        });
        const popup = page.waitForEvent("popup");
        await float.click();
        const opened = await popup;
        await expect(opened).toHaveURL(
          "https://wa.me/" + number + "?text=" + encodeURIComponent(greeting),
        );
        await opened.close();
      }
      if (route.startsWith("products/")) {
        await page.getByLabel("Quantity").fill("7");
        const link = page.getByRole("link", { name: "Inquire on WhatsApp" });
        const text =
          "Assalamualaikum, I am interested in " +
          item.name +
          ".\n\nMaterial: " +
          item.material +
          "\nSize: " +
          item.variant +
          "\nQuantity: 7\n\nPlease share the price and availability.\n\nProduct link: " +
          page.url();
        await expect(link).toHaveAttribute(
          "href",
          "https://wa.me/" + number + "?text=" + encodeURIComponent(text),
        );
        await link.scrollIntoViewIfNeeded();
        const tab = page.waitForEvent("popup");
        await link.click();
        const chat = await tab;
        await expect(chat).toHaveURL(
          "https://wa.me/" + number + "?text=" + encodeURIComponent(text),
        );
        await chat.close();
        await page.screenshot({
          path: "../docs/screenshots/whatsapp-product-" + width + ".png",
        });
      }
      if (
        ["contact", "custom-order", "wholesale", "quotation", ""].includes(
          route,
        )
      ) {
        const links = page.locator("main .waLink,footer .waLink");
        await expect(links).toHaveCount(route ? 2 : 5);
        for (const link of await links.all()) {
          await expect(link).toHaveAttribute(
            "href",
            "https://wa.me/" + number + "?text=" + encodeURIComponent(greeting),
          );
          await expect(link).toHaveAttribute("target", "_blank");
        }
      }
      if (route === "checkout") {
        const order = page.getByRole("button", { name: "Place order" });
        await order.evaluate((e) => e.scrollIntoView({ block: "end" }));
        await page.waitForTimeout(180);
        const a = await order.boundingBox(),
          b = await float.boundingBox();
        expect(
          b.x >= a.x + a.width ||
            b.y + b.height <= a.y ||
            b.y >= a.y + a.height,
        ).toBeTruthy();
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
    phone = "923001234567";
    await page.goto("/contact");
    await expect(page.locator("main .waLink")).toContainText("+" + phone);
    await expect(float).toHaveAttribute("href", new RegExp(phone));
    await page.goto("/admin");
    await expect(page.locator(".waDock,.waLink")).toHaveCount(0);
  });
}
