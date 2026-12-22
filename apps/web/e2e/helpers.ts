import { fileURLToPath } from "node:url";
import { expect, type Page } from "@playwright/test";

export const demoPhoto = (name: string) => fileURLToPath(new URL(`../../api/cairn/fixtures/photos/${name}`, import.meta.url));

export async function startJob(page: Page) {
  await page.goto("/app");
  await page.getByText("Pre-pour evidence record").click();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Which location");
}

export async function type(page: Page, text: string) {
  await page.getByRole("button", { name: "Type", exact: true }).click();
  await page.getByRole("textbox").fill(text);
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

export async function takePhoto(page: Page, name: string) {
  await page.locator('input[type="file"][capture]').first().setInputFiles(demoPhoto(name));
}

export const heading = (page: Page) => page.getByRole("heading", { level: 1 });
