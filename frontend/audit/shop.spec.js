import { test, expect } from "@playwright/test";
import { readFileSync, unlinkSync } from "node:fs";
import { createRequire } from "node:module";
const mongoose = createRequire(process.cwd() + "/../backend/package.json")(
  "mongoose",
);
test("shopkeeper from an empty ledger", async ({ page: p }) => {
  test.setTimeout(120000);
  const uri = JSON.parse(readFileSync(process.env.AUDIT_FILE));
  unlinkSync(process.env.AUDIT_FILE);
  expect(uri.startsWith("mongodb://127.0.0.1:")).toBeTruthy();
  const db = await mongoose.createConnection(uri).asPromise();
  try {
    await p.setViewportSize({ width: 1440, height: 1000 });
    const d = p.locator("dialog"),
      m = p.locator("main");
    const click = (name, root = p) =>
      root
        .getByRole("button", { name, exact: true })
        .first()
        .click({ timeout: 5000 });
    const field = (name, root = m) => root.locator('[name="' + name + '"]');
    const fill = async (data, root = m) => {
      for (const [k, v] of Object.entries(data))
        await field(k, root).fill(String(v));
    };
    const shot = (name) =>
      p.screenshot({
        path:
          "../docs/screenshots/audit/" +
          (process.env.CAPTURE || "after") +
          "-" +
          name +
          ".png",
        fullPage: true,
      });
    const get = async (path) => {
      const r = await p.request.get("/api/v1/" + path);
      expect(r.ok()).toBeTruthy();
      return r.json();
    };
    const post = async (name, root = m) => {
      const pending = p.waitForResponse(
        (r) => r.request().method() === "POST" && !r.url().includes("/auth/"),
        { timeout: 6000 },
      );
      await click(name, root);
      const r = await pending;
      expect(r.ok(), await r.text()).toBeTruthy();
    };
    p.on("dialog", (a) => a.accept());
    await p.goto("/login");
    await p.getByLabel("Email").fill("admin@example.test");
    await p.getByLabel("Password").fill(process.env.E2E_PASSWORD);
    await click("Sign in");
    await expect(p.getByText("Recent transactions")).toBeVisible();
    await click("Cashbook");
    await p.getByText("Set opening cash").click();
    await fill({ paid: 100000 });
    await post("Record opening cash");
    await expect(m.getByText("Set opening cash")).toHaveCount(0);
    async function add(type, data, unit) {
      await click("+ Add " + type);
      await fill(data, d);
      if (unit) {
        await field("category", d).selectOption({ label: "Covers" });
        await field("unit", d).selectOption(unit);
      }
      await post("Save " + type, d);
      await expect(d).toHaveCount(0);
    }
    await click("Settings");
    await click("Warehouses", m);
    await add("Warehouse", { name: "Store" });
    await click("Categories");
    await add("Category", { name: "Covers" });
    const product = {
      name: "Blue cover",
      sku: "BLUE",
      material: "PE",
      variant: "10 ft",
      color: "Blue",
      price: 1500,
      threshold: 5,
    };
    await click("Products");
    await add("Product", product, "piece");
    await click("Suppliers");
    await add("Supplier", { name: "Mill", phone: "03000000001" });
    async function deal(section, action, amount, qty, cost) {
      await click("Dashboard");
      await click(action, m.locator(".overview"));
      await d.locator("select").first().selectOption({ index: 1 });
      if (qty) {
        await d.getByLabel(/Product/).selectOption({ index: 1 });
        await d.getByLabel("Quantity").fill(String(qty));
        if (cost) await d.getByLabel(/Unit cost/).fill(String(cost));
      }
      await d.getByLabel(/Amount (paid|received)/).fill(String(amount));
      if (section === "Sales") await shot("sale");
      await post(qty ? (cost ? "Save Purchase" : "Complete Sale") : action, d);
      await expect(d.locator("form")).toHaveCount(0);
      await expect(d.getByText("Print", { exact: true })).toBeVisible();
      if (!cost) {
        for (const label of [
          qty ? "Download invoice PDF" : "Download payment PDF",
          "80 mm PDF",
        ]) {
          const waiting = p.waitForEvent("download", { timeout: 10000 });
          await d.getByText(label, { exact: true }).click();
          const download = await waiting;
          expect(await download.failure()).toBeNull();
          expect(
            readFileSync(await download.path())
              .subarray(0, 4)
              .toString(),
          ).toBe("%PDF");
        }
      }
      await p.emulateMedia({ media: "print" });
      await expect(d.locator(".print-heading")).toBeVisible();
      await expect(d.getByText("Print", { exact: true })).toBeHidden();
      await p.pdf({
        format: "A4",
        path: "../docs/screenshots/audit/" + section + "-preview.pdf",
      });
      await shot(section + "-print");
      await p.emulateMedia({ media: "screen" });
      await click("Close", d);
    }
    const pay = (n) => deal("Payments Made", "Pay Supplier", n);
    const receive = (n) => deal("Cash Received", "Receive Payment", n);
    await deal("Purchases", "New Purchase", 0, 100, 1000);
    async function dashboard(stage, totals, stock) {
      await click("Dashboard");
      for (const [label, amount] of Object.entries(totals)) {
        const tile = m.locator(".metric").filter({ hasText: label });
        await expect(tile.locator("strong")).toHaveText(
          "PKR " + amount + ".00",
        );
      }
      await expect(m.locator(".valuation strong").first()).toHaveText(
        "PKR " + stock + ".00",
      );
      await p.screenshot({
        path: "../docs/screenshots/audit/dashboard-" + stage + ".png",
        fullPage: true,
      });
    }
    await pay(60000);
    expect((await get("purchases"))[0].remaining).toBe(4000000);
    expect((await get("inventory"))[0].quantity).toBe(100);
    await dashboard(
      "purchase",
      {
        "Supplier outstanding": "40,000",
        "Cash in hand": "40,000",
      },
      "100,000",
    );
    await click("Customers");
    await add("Customer", { name: "Farmer", phone: "03000000002" });
    await deal("Sales", "New Sale", 0, 20);
    await receive(20000);
    expect((await get("sales"))[0].remaining).toBe(1000000);
    expect((await get("inventory"))[0].quantity).toBe(80);
    expect((await get("reports")).gross).toBe(1000000);
    await dashboard(
      "sale",
      {
        "Net sales": "30,000",
        "Net profit": "10,000",
        "Customer outstanding": "10,000",
        "Supplier outstanding": "40,000",
        "Cash in hand": "60,000",
      },
      "80,000",
    );
    await click("Expenses");
    await fill({ category: "Rent", paid: 2000, notes: "Shop rent" });
    await post("Add Expense");
    expect((await get("reports")).profit).toBe(800000);
    await receive(10000);
    await pay(40000);
    await dashboard(
      "settled",
      {
        "Net profit": "8,000",
        "Customer outstanding": "0",
        "Supplier outstanding": "0",
        "Cash in hand": "28,000",
      },
      "80,000",
    );
    for (const kind of ["sales", "purchases"])
      expect((await get(kind))[0].remaining).toBe(0);
    async function journal() {
      const entries = await db.collection("vouchers").find().toArray();
      const sums = {};
      for (const v of entries) {
        let delta = 0;
        for (const l of v.lines) {
          delta += l.debit - l.credit;
          sums[l.account] = (sums[l.account] || 0) + l.debit - l.credit;
        }
        expect(delta).toBe(0);
      }
      return sums;
    }
    expect(await journal()).toMatchObject({
      Cash: 2800000,
      Inventory: 8000000,
      Receivables: 0,
      Payables: 0,
      Sales: -3000000,
      "Cost of sales": 2000000,
    });
    await p.reload();
    await expect(p.getByText("Recent transactions")).toBeVisible();
    await expect(m.getByText("Sales and purchases")).toBeVisible();
    await shot("dashboard");
    for (const name of ["Customers", "Suppliers"]) {
      await click(name);
      await click("Statement", m);
      await expect(d).toHaveAccessibleName(
        name === "Customers" ? "Farmer" : "Mill",
      );
      await expect(d.getByText(/Balance PKR 0/)).toBeVisible();
      await shot(name);
      const wait = p.waitForEvent("download");
      await d.getByText("Download full statement for printing").click();
      expect(await (await wait).failure()).toBeNull();
      await p.keyboard.press("Escape");
      await expect(d).toHaveCount(0);
    }
    await click("Sales");
    await click("New Sale", m);
    await d.getByLabel(/Customer/).selectOption({ index: 1 });
    await click("Close", d);
    await click("New Sale", m);
    await expect(d.getByLabel(/Customer/)).toHaveValue("");
    await click("Close", d);
    await click("Cashbook");
    await expect(
      m.getByText("PKR 28,000.00", { exact: true }).first(),
    ).toBeVisible();
    await click("Reports");
    await expect(
      m.getByText("PKR 8,000.00", { exact: true }).first(),
    ).toBeVisible();
    await click("Products");
    await add(
      "Product",
      { ...product, name: "Roll", sku: "RAW", price: 10 },
      "m",
    );
    await click("Stock Management");
    await click("Adjust Stock", m);
    await d.locator("select").first().selectOption("opening");
    await d.getByLabel("Product").selectOption({ label: "RAW · Roll 10 ft" });
    await d.getByLabel("Quantity").fill("100");
    await d.getByLabel(/Unit cost/).fill("10");
    await fill({ notes: "Opening roll" }, d);
    await post("Save Adjustment", d);
    await expect(d).toHaveCount(0);
    await click("Material Sent & Received");
    await field("product").selectOption({ label: "RAW" });
    await fill({ quantity: 100, notes: "Stitching" });
    await post("Send Material", m.locator("form"));
    await expect(m.getByText(/Pending 100 m/)).toBeVisible();
    await click("Receive Material", m);
    await fill({ quantity: 70, waste: 5, notes: "Returned roll" });
    await post("Receive Material", m.locator("form"));
    await expect(m.getByText(/Pending 25 m/)).toBeVisible();
    await m.getByRole("button", { name: /Charges/ }).click();
    await fill({ amount: 5000 }, d);
    await post("Save charge", d);
    await m.getByRole("button", { name: /Charges .*5,000/ }).click();
    await d.locator("select").first().selectOption("pay");
    await fill({ amount: 3000 }, d);
    await post("Pay processing balance", d);
    await expect(
      m.getByRole("button", { name: /Charges .*2,000/ }),
    ).toBeVisible();
    await shot("materials");
    expect(await db.collection("jobs").findOne({})).toMatchObject({
      sent: 100,
      waste: 5,
      pending: 25,
      value: 25000,
    });
    expect(await journal()).toMatchObject({
      Cash: 2500000,
      Inventory: 8070000,
      Payables: -200000,
      "External material": 25000,
    });

    await click("Sales");
    await click("New Sale", m);
    await d
      .getByLabel("Product")
      .selectOption({ label: "BLUE · Blue cover 10 ft" });
    await d.getByLabel("Quantity").fill("-1");
    expect(
      await d
        .getByLabel("Quantity")
        .evaluate((el) => el.validity.rangeUnderflow),
    ).toBeTruthy();
    await d.getByLabel("Quantity").fill("1");
    await click("+ Add product", d);
    await d
      .getByLabel("Product")
      .last()
      .selectOption({ label: "RAW · Roll 10 ft" });
    await d.getByLabel(/Discount/).fill("10");
    await click("Pay in full", d);
    await expect(d.getByLabel(/Amount received/)).toHaveValue("1500.00");
    await post("Complete Sale", d);
    await expect(d.getByText("Download invoice PDF")).toBeVisible();
    await p.evaluate(() => {
      window.print = () => {
        window.printRequested = true;
      };
    });
    await click("Print", d);
    expect(await p.evaluate(() => window.printRequested)).toBe(true);
    await click("Close", d);
    expect((await get("sales"))[0]).toMatchObject({
      remaining: 0,
      total: 150000,
      discount: 1000,
    });
    for (const section of ["Sales", "Purchases"]) {
      await click(section);
      await click("Return", m);
      await fill({ quantity: 1 }, d);
      await post("Confirm Return", d);
      await expect(d).toHaveCount(0);
    }
    await receive(100);
    await pay(200);
    expect(await journal()).toMatchObject({
      "Customer advances": -10000,
      "Supplier advances": 20000,
    });
    await click("Suppliers");
    await click("Statement", m);
    await expect(
      d.getByText(/Balance PKR 2,000.00 .*Advance PKR 200.00/),
    ).toBeVisible();
    await shot("supplier-advance");
    await click("Close", d);
    await click("Categories");
    await add("Category", { name: "Trial category" });
    const search = m.getByRole("searchbox");
    await search.fill("Trial");
    await click("Edit", m);
    await fill({ name: "Trial renamed" }, d);
    await click("Save Category", d);
    await expect(m.getByText("Trial renamed")).toBeVisible();
    await click("Archive", m);
    await expect(m.getByText("Archived", { exact: true }).last()).toBeVisible();
    await m.getByLabel("Status").selectOption("true");
    await expect(m.getByText(/No matches/)).toBeVisible();
    await search.fill("");
    await m.getByLabel("Status").selectOption("");
    for (let i = 0; i < 12; i++) {
      const r = await p.request.post("/api/v1/categories", {
        data: { name: "Batch " + String(i).padStart(2, "0") },
        headers: { Origin: "http://localhost:3391" },
      });
      expect(r.status()).toBe(201);
    }
    await p.reload();
    await click("Categories");
    await m.getByLabel("Sort records").selectOption("name");
    await expect(m.locator("tbody tr").first()).toContainText("Batch 00");
    await click("Next", m);
    await expect(m.getByText("Trial renamed")).toBeVisible();
    await click("Previous", m);
    await expect(m.locator("tbody tr").first()).toContainText("Batch 00");
  } finally {
    await db.close();
  }
});
