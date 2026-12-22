import { expect, test } from "@playwright/test";

test("all five stress conditions behave as expected in the lab", async ({ page }) => {
  await page.goto("/demo?run=noisy_hinglish");
  await expect(page.getByText(/of \d+ checks behaved as expected/)).toHaveCount(1);
  const idle = page.getByRole("button", { name: "Run", exact: true });
  for (let left = 4; left > 0; left--) {
    await expect(idle).toHaveCount(left);
    await idle.first().click();
  }
  const totals = page.getByText(/(\d+) of \1 checks behaved as expected/);
  await expect(totals).toHaveCount(5);
  await expect(page.getByText("✗")).toHaveCount(0);
  await page.screenshot({ path: "test-results/shots/demo.png", fullPage: true });
});

test("an unseen checklist becomes a running job", async ({ page }) => {
  await page.goto("/studio");
  await page.getByRole("button", { name: "Start from a checklist" }).click();
  await page.getByRole("button", { name: "Use example" }).click();
  await page.getByLabel("Task name").fill(`Unseen job ${Date.now()}`);
  await page.getByRole("button", { name: "Make a draft pack" }).click();
  await expect(page.getByRole("heading", { name: "What the worker will be asked" })).toBeVisible();
  await page.getByPlaceholder(/length dhai meter/).fill("length dhai meter\nis it safe to start?");
  await page.getByRole("button", { name: "Try these sentences" }).click();
  await expect(page.getByText("Length: 2.5 m")).toBeVisible();
  await expect(page.getByText(/Refused, sent to: Safety officer/)).toBeVisible();
  await page.screenshot({ path: "test-results/shots/studio.png", fullPage: true });
  await page.getByRole("button", { name: "Make it available to workers" }).click();
  await page.getByRole("link", { name: "Open the worker app" }).click();
  await expect(page.getByText("Unseen job").first()).toBeVisible();
});
