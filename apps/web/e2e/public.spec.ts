import { expect, test } from "@playwright/test";

for (const path of ["/", "/how-it-works", "/trust", "/evaluation", "/design"]) {
  test(`${path} renders without sideways scroll or console errors`, async ({ page }, info) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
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

test("a visitor can ask an example fact for its proof", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /^Crew/ }).click();
  await expect(page.locator("mark")).toHaveText("crew pandrah log");
  await page.getByRole("button", { name: /^Depth/ }).click();
  await expect(page.getByText("Nobody said a depth")).toBeVisible();
});

test("people who ask for less motion get the whole landing page without scroll effects", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByText("Sent to the site engineer")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Send with proof" })).toBeAttached();
  const tall = await page.locator("section", { has: page.getByRole("heading", { name: "One stone for every step." }) }).evaluate((s) => s.clientHeight / window.innerHeight);
  expect(tall).toBeLessThan(1.6);
});

test("a newly opened page starts at the top", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 3000));
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(500);
  await page.goto("/trust");
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
});

test("the how-to-use link leads to the steps", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "See how to use it" }).click();
  await expect(page.getByRole("heading", { name: "How to use it" })).toBeInViewport();
  await page.goto("/app");
  await page.getByRole("link", { name: "New here? See how to use it" }).click();
  await expect(page.getByRole("heading", { name: "How to use it" })).toBeInViewport();
});
