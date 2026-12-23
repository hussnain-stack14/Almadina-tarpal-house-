import { test, expect } from "@playwright/test";
test("upload a PC photo and open the saved product in the storefront", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.goto("/login");
  await page.getByLabel("Email").fill("admin@example.test");
  await page.getByLabel("Password").fill(process.env.E2E_PASSWORD);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Sign in");
  await expect(page.getByText("Recent transactions")).toBeVisible();
  const category = await page.request.post("/api/v1/categories", {
    data: { name: "Upload test" },
    headers: { Origin: "http://localhost:3391" },
  });
  expect(category.ok()).toBeTruthy();
  await click("Products");
  const d = page.locator("dialog");
  async function fillProduct(sku) {
    await click("+ Add Product");
    for (const [name, value] of Object.entries({
      name: sku === "PC-COVER" ? "Uploaded tarp" : "Plain tarp",
      sku,
      variant: "12 ft",
      color: "Blue",
      material: "PE",
      price: "1250",
      threshold: "2",
    }))
      await d.locator('[name="' + name + '"]').fill(value);
    await d.locator('[name="category"]').selectOption({ label: "Upload test" });
    await d.locator('[name="unit"]').selectOption("piece");
    await d.locator('[name="published"]').check();
  }
  const save = async () => {
    const saved = page.waitForResponse(
      (r) =>
        r.request().method() === "POST" && r.url().endsWith("/api/v1/products"),
    );
    await click("Save Product");
    const response = await saved;
    expect(response.status()).toBe(201);
    return response.json();
  };
  await fillProduct("PLAIN-COVER");
  expect((await save()).image).toBeFalsy();
  await expect(d).toBeHidden();
  await fillProduct("PC-COVER");
  const chooser = page.waitForEvent("filechooser");
  await click("Browse PC");
  await (await chooser).setFiles("public/tarp.png");
  await d.getByAltText("Product preview").evaluate((i) => i.decode());
  await d.screenshot({ path: "../docs/screenshots/product-upload.png" });
  const product = await save();
  expect(product.image).toMatch(/^\/api\/v1\/product-images\//);
  await page.goto("/products/" + product._id);
  const photo = page.locator(".large img");
  await expect(photo).toHaveJSProperty(
    "src",
    new URL(product.image, page.url()).href,
  );
  await photo.evaluate((i) => i.decode());
  await page.reload();
  await page.locator(".large img").evaluate((i) => i.decode());
});
