import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests: a real browser goes through the student journey on localhost.
 *   npm run test:e2e          (starts its own dev server; stop `npm run dev` first)
 * The server must run with SAMPLE_DATA=off: the built-in sample course would hide the test's own lessons.
 *   npm run test:e2e -- --ui  (watch it step by step)
 * The tests create and then delete their own student and course module in the local database.
 */
export default defineConfig({
  testDir: "./e2e",
  // One journey that builds on itself, so tests run in order in one worker
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], channel: process.env.PW_CHANNEL } }],
  webServer: {
    command: "npm run dev",
    env: { SAMPLE_DATA: "off" },
    url: "http://localhost:3000/login",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
