import { expect } from "@playwright/test";
export async function verifyControls(page) {
  const unnamed = await page
    .locator("input:visible,textarea:visible,select:visible,button:visible")
    .evaluateAll((nodes) =>
      nodes
        .filter(
          (n) =>
            !n.getAttribute("aria-label") &&
            !n.getAttribute("aria-labelledby") &&
            !n.innerText?.trim() &&
            ![...(n.labels || [])].some((l) => l.textContent.trim()),
        )
        .map((n) => [n.tagName, n.name, n.placeholder]),
    );
  expect(unnamed, "Each visible form control needs a name").toEqual([]);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
}
