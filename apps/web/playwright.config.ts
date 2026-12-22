import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig, devices } from "@playwright/test";

const api = "http://127.0.0.1:8123";
// Set LIVE_URL to test a published site instead of a local build.
const live = process.env.LIVE_URL;
const web = "http://127.0.0.1:4174";
const python = process.env.PYTHON ?? (process.platform === "win32" ? ".venv\\Scripts\\python.exe" : ".venv/bin/python");

export default defineConfig({
  testDir: "e2e",
  // Generous limits: the dev machine sometimes stalls local connections for 10 to 20 seconds.
  timeout: 90_000,
  expect: { timeout: 30_000 },
  fullyParallel: true,
  workers: 3,
  reporter: "list",
  use: { baseURL: live ?? web },
  webServer: live ? undefined : [
    {
      command: `${python} -m uvicorn cairn.server:app --port 8123`,
      cwd: "../api",
      url: `${api}/health`,
      env: { DATA_DIR: mkdtempSync(join(tmpdir(), "cairn-e2e-")), ASR_PROVIDER: "mock" },
    },
    { command: "npm run preview -- --host 127.0.0.1 --port 4174", url: web, env: { VITE_PROXY_API: api } },
  ],
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"] }, testIgnore: /mic|desk/ },
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, testIgnore: /mic|worker/ },
    {
      // The fake microphone adds about ten seconds to browser start, so only one test uses it.
      name: "microphone",
      testMatch: /mic/,
      use: {
        ...devices["Pixel 7"],
        permissions: ["microphone"],
        launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] },
      },
    },
  ],
});
