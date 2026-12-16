import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests: a real browser goes through the student journey on localhost.
 *   npm run test:e2e          (uses the dev server if it's already running, otherwise starts one)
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
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000/login",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
