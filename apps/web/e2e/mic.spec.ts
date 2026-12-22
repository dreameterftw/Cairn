import { expect, test } from "@playwright/test";
import { startJob } from "./helpers";

test("a real recording is never given made-up text", async ({ page }) => {
  await startJob(page);
  await page.getByRole("button", { name: "Speak" }).click();
  await expect(page.getByText(/Listening|Too noisy/)).toBeVisible();
  await page.waitForTimeout(900);
  await page.getByRole("button", { name: "Stop and send" }).click();
  await expect(page.getByRole("alert")).toContainText("Speech recognition is not set up");
});

test("hands-free mode starts listening after the question", async ({ page }) => {
  await startJob(page);
  await page.getByRole("button", { name: "Options" }).click();
  await page.getByRole("switch", { name: /Hands-free/ }).click();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.getByText(/Listening|Too noisy/)).toBeVisible({ timeout: 15_000 });
});
