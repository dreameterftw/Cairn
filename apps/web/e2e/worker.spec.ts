import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { demoPhoto, heading, startJob, takePhoto, type } from "./helpers";

const shot = (name: string) => ({ path: `test-results/shots/worker-${name}.png`, scale: "css" as const });

test("a worker completes a record with typing and photos, then sends it", async ({ page }) => {
  await startJob(page);
  await page.screenshot(shot("1-ask"));
  await type(page, "grid B4");
  await expect(heading(page)).toContainText("photo of the formwork");

  await takePhoto(page, "rebar_blurred.jpg");
  await expect(page.getByText("This looks blurred.")).toBeVisible();
  await page.screenshot(shot("2-blur"));
  await page.getByRole("button", { name: "Send anyway" }).click();
  await expect(page.getByText("This photo is blurred. Hold the phone still")).toBeVisible();
  await takePhoto(page, "formwork.jpg");
  await expect(heading(page)).toContainText("photo of the reinforcement");
  await takePhoto(page, "rebar.jpg");

  await expect(heading(page)).toContainText("length, width and depth");
  await type(page, "lambai barah meter, chaudai teen meter, gehrai zero point two meter");
  await expect(heading(page)).toContainText("I heard length 12 m, width 3 m, depth 0.2 m. Correct?");
  await page.screenshot(shot("3-readback"));
  await page.getByRole("button", { name: "Yes" }).click();

  await type(page, "volume 9 cubic meter");
  await page.getByRole("button", { name: "Yes" }).click();
  await expect(heading(page)).toContainText("slump");
  await page.getByRole("link", { name: /open items/ }).click();
  await expect(page.getByText("does not match the planned volume")).toBeVisible();
  await page.screenshot({ ...shot("4-issues"), fullPage: true });
  await page.getByRole("link", { name: "Back to the job" }).click();

  await page.getByRole("button", { name: "I can't get this" }).click();
  await page.getByRole("button", { name: "I do not have the tool" }).click();
  await type(page, "crew 12 log");
  await page.getByRole("button", { name: "Yes" }).click();
  await expect(heading(page)).toContainText("everything I need");
  await page.getByRole("link", { name: "Check the report" }).click();

  await page.getByRole("button", { name: "Send for review" }).click();
  await expect(page.getByRole("dialog")).toContainText("still open");
  await page.getByRole("link", { name: "Fix them now" }).click();
  await page.locator("li").filter({ hasText: "does not match the planned volume" }).getByRole("button").first().click();
  await expect(page.getByRole("button", { name: "Keep it as it was" })).toBeVisible();
  await page.getByRole("button", { name: "Keep it as it was" }).click();
  await page.goto(`${page.url().replace(/\?.*$/, "")}/dossier`);
  await expect(page.getByAltText("QR code to verify this report")).toBeVisible();
  await page.screenshot({ ...shot("5-dossier"), fullPage: true });
  await page.getByRole("button", { name: "Send for review" }).click();
  await page.getByRole("button", { name: "Send with open items" }).click();
  await expect(page.getByText("Sent for review.")).toBeVisible();
});

test("an approval question is refused and sent to the engineer, in Hindi", async ({ page }) => {
  await startJob(page);
  await page.getByRole("button", { name: "Options" }).click();
  await page.getByRole("switch", { name: "Hindi screen" }).click();
  await page.getByRole("button", { name: "बंद करें" }).click();
  await page.getByRole("button", { name: "विशेषज्ञ से पूछें" }).click();
  await page.getByRole("textbox").fill("ढलाई कर दें?");
  await page.getByRole("button", { name: "विशेषज्ञ को भेजें" }).click();
  await expect(page.getByText("साइट इंजीनियर को भेज दिया है")).toBeVisible();
  await page.screenshot(shot("6-hindi"));
});

test("screens fit a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await startJob(page);
  await type(page, "length barah meter, crew 12 log");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await page.screenshot(shot("7-small"));
});

test("danger button sends an urgent report and never replaces a call", async ({ page, request }) => {
  const start = await request.post("/api/sessions", { data: { pack_id: "ac_service_visit", lang: "hinglish", synthetic: true } });
  const { id } = await start.json();
  await page.goto(`/app/s/${id}`);
  await page.getByRole("button", { name: "Danger" }).click();
  await expect(page.getByRole("link", { name: "Call 112" })).toHaveAttribute("href", "tel:112");
  await page.screenshot({ path: "test-results/shots/danger.png", animations: "disabled" });
  await page.getByRole("button", { name: "Bare electric wire" }).click();
  await expect(page.getByRole("status").first()).toContainText("call 112");
  await page.screenshot({ path: "test-results/shots/danger-sent.png" });
  const view = await (await request.get(`/api/sessions/${id}`)).json();
  expect(view.tickets[0].urgent).toBe(true);
});

test("yes and no stay on screen when three values are read back on a small phone", async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 700 });
  const { id } = await (await request.post("/api/sessions", { data: { pack_id: "ac_service_visit", lang: "hinglish" } })).json();
  await request.post(`/api/sessions/${id}/turn`, { multipart: { text: "split AC, return 26 degree, supply 13 degree, pressure 70 psi" } });
  await request.post(`/api/sessions/${id}/evidence`, { multipart: { field: "label_photo", photo: { name: "a.jpg", mimeType: "image/jpeg", buffer: readFileSync(demoPhoto("slump.jpg")) } } });
  await page.addInitScript(() => localStorage.setItem("cairn-prefs", JSON.stringify({ state: { lang: "hi" }, version: 0 })));
  await page.goto(`/app/s/${id}`);
  const yes = page.getByRole("button", { name: /हाँ/ });
  await expect(yes).toBeVisible();
  await page.screenshot({ path: "test-results/shots/worker-9-readback-small.png" });
  const box = (await yes.boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(700);
});

test("swiping an item left moves it to the end, and undo brings it back", async ({ page }) => {
  await startJob(page);
  await page.getByRole("link", { name: /open items/ }).click();
  const first = page.locator("li p.text-lg").first();
  const name = await first.textContent();
  await page.waitForTimeout(600); // let the page change finish
  const card = (await first.boundingBox())!;
  await page.mouse.move(card.x + 200, card.y + 10);
  await page.mouse.down();
  for (let x = 200; x >= 20; x -= 20) {
    await page.mouse.move(card.x + x, card.y + 10);
    await page.waitForTimeout(20); // a finger moves over several frames
  }
  await page.mouse.up();
  await expect(page.getByText("Moved to the end. Still open.")).toBeVisible();
  await expect(first).not.toHaveText(name!);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(first).toHaveText(name!);
});
