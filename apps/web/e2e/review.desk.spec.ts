import { readFileSync } from "node:fs";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { demoPhoto } from "./helpers";

/** Creates a submitted record through the API, so each test owns its data. */
async function submitted(request: APIRequestContext) {
  const start = await request.post("/api/sessions", { data: { pack_id: "pre_pour_record", lang: "hinglish", synthetic: true } });
  const { id } = await start.json();
  const say = (text: string) => request.post(`/api/sessions/${id}/turn`, { multipart: { text } });
  await say("grid B4");
  await request.post(`/api/sessions/${id}/evidence`, { multipart: { field: "rebar_photo", photo: { name: "a.jpg", mimeType: "image/jpeg", buffer: readFileSync(demoPhoto("rebar.jpg")) } } });
  await say("length 12 nahi 14 meter, width teen meter, dhalai kar sakte hain kya?");
  await request.post(`/api/sessions/${id}/submit`, { data: { acknowledge_gaps: true } });
  return id as string;
}

test("reviewer checks proof, answers the expert question and returns one item", async ({ page, request }) => {
  const id = await submitted(request);
  await page.goto("/review");
  await expect(page.getByRole("heading", { name: "Records" })).toBeVisible();
  await page.screenshot({ path: "test-results/shots/review-queue.png" });
  await page.goto(`/review/${id}`);
  await page.getByRole("button", { name: /^Length 14 m/ }).click();
  await expect(page.locator("mark")).toHaveText("length 12 nahi 14 meter");
  await expect(page.getByText("Every value recorded")).toBeVisible();
  await page.screenshot({ path: "test-results/shots/review-record.png", fullPage: true });

  await page.getByRole("button", { name: "Accept for record" }).click();
  await expect(page.getByRole("alert")).toContainText("Resolve the open expert question first");
  await page.getByLabel("Answer", { exact: true }).fill("I will inspect at 4 pm");
  await page.getByRole("button", { name: "Send answer to the worker" }).click();
  await expect(page.getByRole("complementary").getByText("Site engineer: I will inspect at 4 pm")).toBeVisible();

  await page.getByLabel("Send back: Length").check();
  await page.getByLabel("Note").fill("Measure the length again");
  await page.getByRole("button", { name: "Return 1 marked items" }).click();
  await expect(page.getByText("Sent back. Waiting for the worker.")).toBeVisible();
  await page.goto(`/app/s/${id}`);
  await expect(page.getByText("Measure the length again")).toBeVisible();
});

test("audit page verifies the chain and spots a wrong printed code", async ({ page, request }) => {
  const id = await submitted(request);
  await page.goto(`/audit/${id}`);
  await page.getByRole("button", { name: "Verify integrity" }).click();
  await expect(page.getByText(/events are in order and unchanged/)).toBeVisible();
  await page.getByLabel(/Code printed/).fill("abc123");
  await expect(page.getByText("Your printed code does not match", { exact: false })).toBeVisible();
  await page.screenshot({ path: "test-results/shots/audit.png" });
});

test("expert queue and printed dossier", async ({ page, request }) => {
  const id = await submitted(request);
  await page.goto("/review/escalations");
  await expect(page.getByText("dhalai kar sakte hain kya?").first()).toBeVisible();
  await page.goto(`/review/${id}`);
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("heading", { name: "Facts and proof" })).toBeVisible();
  await expect(page.getByAltText("QR code to verify this report")).toBeVisible();
  await page.screenshot({ path: "test-results/shots/print.png", fullPage: true });
});

test("proof file downloads from the record", async ({ page, request }) => {
  const id = await submitted(request);
  await page.goto(`/review/${id}`);
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download proof file" }).first().click();
  expect((await download).suggestedFilename()).toBe(`cairn-${id}.zip`);
});

test("insights show what goes missing and export a spreadsheet", async ({ page, request }) => {
  const id = await submitted(request);
  await request.post(`/api/sessions/${id}/submit`, { data: { acknowledge_gaps: true } });
  await page.goto("/review/insights");
  await expect(page.getByRole("columnheader", { name: "Missing when sent" }).first()).toBeVisible();
  await page.screenshot({ path: "test-results/shots/insights.png", fullPage: true });
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /Download spreadsheet/ }).first().click();
  expect(readFileSync(await (await download).path(), "utf8")).toContain("Record,Synthetic demo");
});

test("a tampered copy breaks the chain, and the real record stays intact", async ({ page, request }) => {
  const id = await submitted(request);
  await page.goto(`/audit/${id}`);
  await page.getByRole("button", { name: "Show what tampering looks like" }).click();
  await expect(page.getByText(/was changed after it was recorded/)).toBeVisible();
  await expect(page.getByText("The stored record is untouched.")).toBeVisible();
  await page.getByRole("button", { name: "Verify integrity" }).click();
  await expect(page.getByText(/events are in order and unchanged/)).toBeVisible();
});

test("the console works from the keyboard", async ({ page, request }) => {
  const id = await submitted(request);
  await page.goto("/review?show=all&demo=yes");
  await expect(page.getByRole("table")).toBeVisible();
  await page.keyboard.press("j");
  await expect(page.locator("tr[aria-current]")).toHaveCount(1);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Facts" })).toBeVisible();

  await page.keyboard.press("Control+k");
  await page.getByRole("combobox").fill(`audit ${id.slice(-6)}`);
  await expect(page.getByRole("option")).toHaveCount(1);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/audit/${id}`));
});

test("a stray A key never files a record", async ({ page, request }) => {
  const id = await submitted(request);
  await page.goto(`/review/${id}`);
  await expect(page.getByText("Complete enough to file. Not a safety approval.")).toBeVisible();
  await page.keyboard.press("a");
  await expect(page.getByRole("button", { name: "Accept for record" })).toBeFocused();
  expect((await (await request.get(`/api/sessions/${id}`)).json()).status).toBe("SUBMITTED");
});
