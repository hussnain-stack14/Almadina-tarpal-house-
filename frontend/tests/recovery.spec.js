import { test, expect } from "@playwright/test";
test("catalog retry, invalid input, session refresh and sign-in after expiry", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.route(
    "**/api/v1/public/products",
    (route) => route.abort("failed"),
    { times: 1 },
  );
  const response = await page.goto("/products");
  expect(response.headers()["x-frame-options"]).toBe("DENY");
  expect(response.headers()["content-security-policy"]).toContain(
    "frame-ancestors 'none'",
  );
  expect(response.headers()["content-security-policy"]).toContain(
    "connect-src 'self'",
  );
  await expect(page.getByText("Catalog unavailable.")).toBeVisible();
  await page.screenshot({
    path: "../docs/screenshots/audit/catalog-retry-tablet.png",
  });
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByLabel("Search products")).toBeVisible();
  await page.goto("/login");
  const email = page.getByLabel("Email"),
    password = page.getByLabel("Password");
  await email.fill("invalid");
  await password.fill("short");
  await page.getByRole("button", { name: "Sign in" }).click();
  expect(await email.evaluate((e) => e.validity.typeMismatch)).toBe(true);
  expect(await password.evaluate((e) => e.validity.tooShort)).toBe(true);
  await email.fill("admin@example.test");
  await password.fill(process.env.E2E_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Recent transactions")).toBeVisible();
  await context.clearCookies({ name: "access" });
  const refresh = page.waitForResponse((r) =>
    r.url().endsWith("/auth/refresh"),
  );
  await page.reload();
  expect((await refresh).status()).toBe(204);
  await expect(page.getByText("Recent transactions")).toBeVisible();
  await page.screenshot({
    path: "../docs/screenshots/audit/refreshed-tablet.png",
    fullPage: true,
  });
  await context.clearCookies({ name: /^(access|refresh)$/ });
  await page.reload();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  await expect(page.getByText("Recent transactions")).toHaveCount(0);
});
