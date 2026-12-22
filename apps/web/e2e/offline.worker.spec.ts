import { expect, test } from "@playwright/test";
import { heading, startJob, type } from "./helpers";

test("work continues offline and syncs when the connection returns", async ({ page, context }) => {
  await startJob(page);
  await context.setOffline(true);
  await expect(page.getByText("You are offline.")).toBeVisible();
  await page.getByRole("button", { name: "Type instead" }).click();
  await page.getByRole("textbox").fill("grid C2");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText("1 waiting to send")).toBeVisible();
  await page.getByLabel("Record next").selectOption({ label: "Crew" });
  await page.getByRole("button", { name: "Type instead" }).click();
  await page.getByRole("textbox").fill("12");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText("2 waiting to send")).toBeVisible();
  await page.screenshot({ path: "test-results/shots/worker-8-offline.png", scale: "css" });

  await context.setOffline(false);
  await expect(heading(page)).toContainText("photo of the formwork");
  await page.goto(`${page.url()}/dossier`);
  await expect(page.getByText("C2", { exact: true })).toBeVisible();
  await expect(page.getByText("12", { exact: true })).toBeVisible();
});

test("the installed app opens without a connection", async ({ page, context }) => {
  await startJob(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText("Saved on this phone")).toBeVisible();
  await context.setOffline(false);
  await type(page, "grid D1");
});
