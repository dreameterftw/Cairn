import { expect, test } from "@playwright/test";

for (const path of ["/", "/how-it-works", "/trust", "/evaluation"]) {
  test(`${path} renders without sideways scroll or console errors`, async ({ page }, info) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
    await page.waitForTimeout(900);
    await page.screenshot({ path: `test-results/shots/${info.project.name}${path.replace("/", "-")}.png`, fullPage: true, scale: "css" });
  });
}

test("evaluation page shows measured results, failures and what was not run", async ({ page }) => {
  await page.goto("/evaluation");
  await expect(page.getByRole("columnheader", { name: "Cairn, held-out" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Failures" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Speech recognition" })).toBeVisible();
});
