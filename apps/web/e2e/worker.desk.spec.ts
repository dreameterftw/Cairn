import { expect, test } from "@playwright/test";

test("on a computer the question and the whole checklist sit side by side", async ({ page }) => {
  await page.goto("/app");
  await page.getByText("Pre-pour evidence record").click();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  const list = page.getByRole("complementary", { name: "Checklist" });
  await expect(list).toBeVisible();
  const question = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
  expect((await list.boundingBox())!.x).toBeGreaterThan(question.x + question.width);

  await page.getByLabel("Type your answer").fill("grid B4");
  await page.keyboard.press("Enter");
  await expect(list.getByRole("button", { name: /Location/ })).toContainText("B4");
  await page.screenshot({ path: "test-results/shots/worker-desk.png" });
  await list.getByRole("button", { name: /Length/ }).click();
  await expect(page.getByRole("dialog", { name: "Length" })).toBeVisible();
});
