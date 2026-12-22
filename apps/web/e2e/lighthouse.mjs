// Measures built pages with Lighthouse on its default simulated phone, served compressed as in production.
// Usage: node e2e/lighthouse.mjs [api address] [site address to measure instead of the local build] [folder]
import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { gzipSync } from "node:zlib";

const api = process.argv[2] ?? "http://127.0.0.1:8133";
const live = process.argv[3];
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const pages = [["landing", "/"], ["worker", "/app"], ["console", "/review?show=all"], ["demo", "/demo"]];

const server = createServer(async (req, res) => {
  const path = new URL(req.url, "http://x").pathname;
  let type, body;
  if (path.startsWith("/api/")) {
    const reply = await fetch(api + req.url.slice(4));
    type = reply.headers.get("content-type") ?? "text/plain";
    body = Buffer.from(await reply.arrayBuffer());
    res.statusCode = reply.status;
  } else {
    const file = extname(path) && existsSync(join("dist", path)) ? path : "/index.html";
    type = types[extname(file)] ?? "application/octet-stream";
    body = readFileSync(join("dist", file));
    if (file.startsWith("/assets/")) res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  }
  res.setHeader("Content-Type", type);
  if (/text|json|svg/.test(type)) { res.setHeader("Content-Encoding", "gzip"); body = gzipSync(body); }
  res.end(body);
}).listen(4190, "127.0.0.1");

const out = process.argv[4] ?? "../../docs/lighthouse";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ["--remote-debugging-port=9333"] });
const rows = [];
for (const [name, path] of pages) {
  const url = (live ?? "http://127.0.0.1:4190") + path;
  const args = ["--yes", "lighthouse@13", `"${url}"`, "--port=9333", "--quiet", "--no-enable-error-reporting", "--output=json", "--output=html", `--output-path=${out}/${name}`];
  await new Promise((done, fail) => spawn("npx", args, { shell: true, stdio: "inherit" }).on("exit", (code) => (code ? fail(new Error(`${name}: ${code}`)) : done())));
  const report = JSON.parse(readFileSync(`${out}/${name}.report.json`, "utf8"));
  rmSync(`${out}/${name}.report.json`);
  const score = (key) => Math.round((report.categories[key]?.score ?? 0) * 100);
  rows.push({ name, performance: score("performance"), accessibility: score("accessibility"), best: score("best-practices"), lcp: report.audits["largest-contentful-paint"].displayValue, cls: report.audits["cumulative-layout-shift"].displayValue, tbt: report.audits["total-blocking-time"].displayValue });
  for (const [id, audit] of Object.entries(report.audits)) {
    if (audit.score !== null && audit.score < 0.9) console.log(` ${name}: ${id} ${audit.displayValue ?? ""}`, (audit.details?.items ?? []).slice(0, 3).map((i) => i.node?.snippet?.slice(0, 130) ?? i.url ?? i.description ?? ""));
  }
}
console.table(rows);
writeFileSync(`${out}/summary.json`, `${JSON.stringify(rows, null, 2)}\n`);
await browser.close();
server.close();
