/**
 * Takes the committed screenshots. Needs the API (with SEED_DEMO=true) and `npm run preview` running.
 * Usage: node e2e/shots.mjs [web address] [folder] [name filter]
 */
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const [web = "http://127.0.0.1:4174", folder = "../../design/screenshots", only = ""] = process.argv.slice(2);
const WIDTHS = [360, 768, 1280, 1920];
const HEIGHT = { 360: 760, 768: 1024, 1280: 800, 1920: 1080 };
mkdirSync(folder, { recursive: true });

const api = async (path, init) => (await fetch(`${web}/api${path}`, init)).json();
const queue = await api("/review/queue");
const record = queue.find((i) => i.record_status === "inconsistent" && i.status === "SUBMITTED")?.id;
const json = { method: "POST", headers: { "Content-Type": "application/json" } };
const { id: job } = await api("/sessions", { ...json, body: JSON.stringify({ pack_id: "pre_pour_record", lang: "hinglish", synthetic: true }) });
const say = (text, focus) => { const form = new FormData(); form.set("text", text); focus?.forEach((f) => form.append("focus", f)); return api(`/sessions/${job}/turn`, { method: "POST", body: form }); };
await say("length barah meter, width teen meter", ["length", "width"]);

const pages = {
// The part after # is the section of the landing page, then how far into it to scroll.
  landing: "/", "landing-problem": "/#1,0.45", "landing-features": "/#2,0", "landing-trail": "/#3,0.4", "landing-how-to-use": "/#4,0", "landing-proof": "/#5,0", "landing-exhibits": "/#6,0", "landing-boundary": "/#7,0", "landing-end": "/#10,0",
  "how-it-works": "/how-it-works", trust: "/trust", evaluation: "/evaluation", demo: "/demo?run=contradiction", design: "/design",
  "app-start": "/app", "app-job": `/app/s/${job}`, "app-issues": `/app/s/${job}/issues`, "app-report": `/app/s/${job}/dossier`,
  review: "/review", record: `/review/${record}`, audit: `/audit/${record}?head=x`, escalations: "/review/escalations", insights: "/review/insights", studio: "/studio?pack=ac_service_visit",
};
const browser = await chromium.launch();
await Promise.all(WIDTHS.map(async (width) => {
  const context = await browser.newContext({ viewport: { width, height: HEIGHT[width] }, colorScheme: width === 768 ? "dark" : "light", serviceWorkers: "block" });
  const page = await context.newPage();
  for (const [name, path] of Object.entries(pages)) {
    if (!name.includes(only)) continue;
    const [url, part] = path.split("#");
    await page.goto(web + url, { waitUntil: "networkidle" });
    if (part) await page.evaluate(([n, into]) => { const box = document.querySelectorAll("#main > section")[n].getBoundingClientRect(); window.scrollTo({ top: box.top + scrollY + box.height * into, behavior: "instant" }); }, part.split(",").map(Number));
    await page.waitForTimeout(part || url === "/" ? 1700 : 1000);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (wide > 0) console.log(`sideways scroll: ${name} at ${width} by ${wide}px`);
    await page.screenshot({ path: `${folder}/${name}-${width}.webp.png`.replace(".webp.png", ".jpg"), type: "jpeg", quality: 72, scale: "css" });
  }
  await context.close();
}));
await browser.close();
