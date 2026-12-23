import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
test.use({ acceptDownloads: true });
test("admin inventory, credit purchase, sale, collection, return, reports and web order", async ({
  page,
}) => {
  test.setTimeout(90000);
  const label = (s) => page.getByLabel(s, { exact: true });
  const click = (s) =>
    page.getByRole("button", { name: s, exact: true }).click();
  await page.goto("/login");
  await label("Email").fill("admin@example.test");
  await label("Password").fill(process.env.E2E_PASSWORD);
  await click("Sign in");
  await expect(page.getByText("Recent transactions")).toBeVisible();
  const call = async (path, body, method = "POST") => {
    const resp = await page.request.fetch("/api/v1/" + path, {
      method,
      data: body,
      headers: { Origin: "http://localhost:3391" },
    });
    expect(resp.ok(), await resp.text()).toBeTruthy();
    return resp.json();
  };
  const category = (await call("categories", { name: "PE Tarpaulin" }))._id;
  const warehouse = (await call("warehouses", { name: "Store" }))._id;
  const product = (
    await call("products", {
      name: "Blue cover",
      category,
      sku: "PE-10",
      unit: "piece",
      color: "Blue",
      material: "PE",
      variant: "10 ft",
      price: 15000,
      threshold: 1,
      published: true,
    })
  )._id;
  const supplier = await call("suppliers", { name: "Mill", phone: "100" });
  const customer = await call("customers", { name: "Shop", phone: "200" });
  const stock = { product, warehouse, notes: "Counter" };
  const purchase = await call("purchases", {
    ...stock,
    quantity: 10,
    rate: 8000,
    paid: 0,
    party: supplier._id,
    key: randomUUID(),
  });
  await call("payments", {
    key: randomUUID(),
    reference: purchase._id,
    paid: 10000,
    notes: "Partial",
  });
  const sale = await call("sales", {
    ...stock,
    quantity: 2,
    paid: 5000,
    party: customer._id,
    key: randomUUID(),
  });
  expect((await call("inventory", undefined, "GET"))[0].quantity).toBe(8);
  expect((await call("sales", undefined, "GET"))[0].remaining).toBe(25000);
  await call("collections", {
    reference: sale._id,
    paid: 25000,
    key: randomUUID(),
    notes: "Balance",
  });
  await call("sale-returns", {
    reference: sale._id,
    quantity: 1,
    key: randomUUID(),
    notes: "Unused",
  });
  expect(
    (await page.request.get("/api/v1/sales/" + sale._id + "/pdf")).ok(),
  ).toBeTruthy();
  await page.setViewportSize({ width: 1440, height: 1050 });
  await page.reload();
  await expect(page.getByText("Recent transactions")).toBeVisible();
  await page.screenshot({
    path: "../docs/screenshots/dashboard.png",
    fullPage: true,
  });
  await click("Reports");
  await expect(page.getByText("Trial balance")).toBeVisible();
  await expect(
    page.getByRole("main").getByRole("button", { name: "Cashbook" }),
  ).toBeVisible();
  await page.screenshot({
    path: "../docs/screenshots/finance.png",
    fullPage: true,
  });
  for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await page
    .getByRole("main")
    .getByRole("button", { name: "Cashbook" })
    .click();
  await expect(page.getByText("Closing", { exact: true })).toBeVisible();
  await page.getByText("Export PDF or Excel").click();
  for (const [label, ext] of [
    ["PDF", "pdf"],
    ["Excel", "xlsx"],
  ]) {
    const response = await page.request.get("/api/v1/exports/cashbook/" + ext);
    expect(response.status()).toBe(200);
    expect((await response.body()).subarray(0, 2).toString()).toBe(
      ext === "pdf" ? "%P" : "PK",
    );
    const pending = page.waitForEvent("download", { timeout: 6000 });
    await page.getByRole("link", { name: label, exact: true }).click();
    const file = await pending;
    expect(file.suggestedFilename()).toBe("cashbook." + ext);
    expect(await file.failure()).toBeNull();
  }
  await click("Sales");
  await click("New Sale");
  const dialog = page.locator("dialog");
  await dialog.locator("select").nth(1).selectOption({ index: 1 });
  await dialog.getByLabel(/Amount received/).fill("150");
  page.once("dialog", (d) => d.accept());
  await click("Complete Sale");
  const invoiceDownload = page.waitForEvent("download", { timeout: 8000 });
  await dialog.getByText("Download invoice PDF").click();
  expect(await (await invoiceDownload).failure()).toBeNull();
  await click("Close");
  await call("job-work", {
    ...stock,
    party: supplier._id,
    quantity: 1,
    key: randomUUID(),
  });
  await click("Material Sent & Received");
  await page.getByRole("button", { name: /Charges ·/ }).click();
  await dialog.locator('[name="amount"]').fill("5000");
  page.once("dialog", (d) => d.accept());
  await click("Save charge");
  await page.getByRole("button", { name: /Charges · PKR 5,000/ }).click();
  await dialog.locator("select").first().selectOption("pay");
  await dialog.locator('[name="amount"]').fill("3000");
  page.once("dialog", (d) => d.accept());
  await click("Pay processing balance");
  await expect(
    page.getByRole("button", { name: /Charges · PKR 2,000/ }),
  ).toBeVisible();
  await click("Settings");
  for (const panel of [
    "Warehouses",
    "Users & Permissions",
    "Audit Logs",
    "Website Settings",
  ]) {
    await page
      .locator("main")
      .getByRole("button", { name: panel, exact: true })
      .click();
    await expect(page.locator("main").getByText(/Loading/)).toHaveCount(0);
    await page.screenshot({
      path: "../docs/screenshots/verified/" + panel + ".png",
      fullPage: true,
    });
  }
  await page.getByText("Invoices and stock", { exact: true }).click();
  await page.locator('[name="prefix"]').fill("ATH");
  await page.locator('[name="warehouse"]').selectOption(warehouse);

  await expect(page.locator('[name="whatsapp"]')).toHaveValue("+923061920877");
  await label("Accept orders").check();
  await click("Save settings");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  expect(await call("settings", undefined, "GET")).toMatchObject({
    prefix: "ATH",
    whatsapp: "923061920877",
  });
  await page.locator(".profile summary").click();
  await click("Sign out");
  await expect(page).toHaveURL("http://localhost:3391/");
  expect((await page.request.get("/api/v1/users")).status()).toBe(401);
  await page.goto("/quotation");
  await label("Name").fill("Buyer");
  await label("Phone").fill("123");
  await page.locator("textarea").fill("Truck cover");
  await click("Send request");
  await expect(page.getByText(/Request received/)).toBeVisible();
  await page.goto("/register");
  await label("Email").fill("customer@example.test");
  await label("Password").fill(randomUUID());
  await click("Create account");
  await expect(page.getByText("My orders")).toBeVisible();
  expect((await page.request.get("/api/v1/users")).status()).toBe(403);
  await page.goto("/products");
  await page.getByLabel("Search products").fill("no-such-size");
  await click("Clear filters");
  await click("Add to cart");
  await page.getByRole("link", { name: "Cart", exact: true }).click();
  await click("Increase quantity");
  await click("Decrease quantity");
  await page.getByText("Checkout", { exact: true }).click();
  await label("Name").fill("Buyer");
  await label("Phone").fill("123");
  await label("Delivery address").fill("Test street");
  await click("Place order");
  await expect(page.getByText(/Pending/)).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await click("Request cancellation");
  await expect(page.getByText(/Cancellation requested/)).toBeVisible();
});
