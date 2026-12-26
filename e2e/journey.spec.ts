import { test, expect, type Browser, type Page } from "@playwright/test";
import { createTestModule, findFreeVideoLesson, liveSessionCount, markEmailVerified, removeTestData, sql, TEST_EMAIL_DOMAIN, TEST_MODULE_SLUG, userId } from "./db";

/**
 * The student journey, end to end:
 *   landing page → Join → sign up → verify → back to checkout → free lesson → locked lesson →
 *   admin gives access → lesson unlocks → device limit logs out the oldest device.
 * Payment itself is added once Razorpay test keys exist (see docs/razorpay-integration.md).
 */

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? "admin-test@example.test";
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "testpass123";
const student = { name: "E2E Student", email: `student-${Date.now()}@${TEST_EMAIL_DOMAIN}`, password: "e2e-pass-12345" };
const freeLesson = `/learn/${TEST_MODULE_SLUG}/free-lesson`;
const paidLesson = `/learn/${TEST_MODULE_SLUG}/paid-lesson`;

test.describe.configure({ mode: "serial" });

let studentPage: Page;

test.beforeAll(async () => {
  await createTestModule();
});

test.afterAll(async () => {
  await removeTestData();
  await sql.end();
});

async function logIn(page: Page, email: string, password: string, next: string) {
  await page.goto(`/login?${new URLSearchParams({ next })}`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL((u) => u.pathname === next.split("?")[0]);
}

async function newStudentDevice(browser: Browser) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await logIn(page, student.email, student.password, "/dashboard");
  return page;
}

test("visitor: pricing button → sign up → verify → back to checkout", async ({ browser }) => {
  const context = await browser.newContext();
  studentPage = await context.newPage();
  const page = studentPage;

  await page.goto("/#pricing");
  const joinPro = page.locator("#pricing article").nth(1).getByRole("link");
  await expect(joinPro).toHaveAttribute("href", "/checkout/pro-monthly");
  await joinPro.click();

  // Logged out, so checkout sends the visitor to sign up and remembers where they were going
  await page.waitForURL(/\/signup\?next=%2Fcheckout%2Fpro-monthly/);
  await expect(page.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login?next=%2Fcheckout%2Fpro-monthly");
  await page.getByLabel("Full name").fill(student.name);
  await page.getByLabel("Email").fill(student.email);
  await page.getByLabel("Password", { exact: true }).fill(student.password);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/verify-email/);

  // Clicking the emailed link is replaced by marking the address verified in the local database
  await markEmailVerified(student.email);
  await logIn(page, student.email, student.password, "/checkout/pro-monthly");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pro plan · Monthly");
  await expect(page.getByText("₹2,499")).toBeVisible();
});

test("student: free lesson opens, paid lesson is locked", async () => {
  const page = studentPage;
  await page.goto(freeLesson);
  await expect(page.getByRole("heading", { name: "E2E free lesson" })).toBeVisible();
  await expect(page.getByText("Video coming soon")).toBeVisible();

  await page.goto(paidLesson);
  await expect(page.getByRole("heading", { name: "E2E paid lesson" })).toBeVisible();
  await expect(page.getByRole("link", { name: "See plans" })).toHaveAttribute("href", "/billing");
  await expect(page.getByText("Video coming soon")).toHaveCount(0);
});

test("student: a real free-preview video plays with the email watermark", async () => {
  const href = await findFreeVideoLesson();
  test.skip(!href, "No free-preview lesson with an encoded video in the local database");
  const page = studentPage;
  await page.goto(href!);
  await expect(page.locator('iframe[src*="mediadelivery.net/embed/"]')).toHaveAttribute("src", /token=[0-9a-f]{64}/);
  await expect(page.getByText(student.email, { exact: true }).first()).toBeAttached();
});

test("admin gives access → the paid lesson unlocks", async ({ browser }) => {
  const adminContext = await browser.newContext();
  const admin = await adminContext.newPage();
  await logIn(admin, ADMIN_EMAIL, ADMIN_PASSWORD, "/admin");
  await admin.goto(`/admin/students/${await userId(student.email)}`);
  await admin.getByLabel("Plan", { exact: true }).selectOption("starter");
  await admin.getByRole("button", { name: "Give access" }).click();
  await expect(admin.getByText("Access given.")).toBeVisible();
  await adminContext.close();

  const page = studentPage;
  await page.goto(paidLesson);
  await expect(page.getByText("Video coming soon")).toBeVisible();
  await expect(page.getByRole("link", { name: "See plans" })).toHaveCount(0);

  await page.goto("/dashboard");
  await expect(page.getByText("Starter").first()).toBeVisible();
});

test("device limit: a third login logs out the oldest device", async ({ browser }) => {
  // studentPage is device 1 (used longest ago); log in on two more
  const second = await newStudentDevice(browser);
  await newStudentDevice(browser);
  await expect.poll(() => liveSessionCount(student.email)).toBe(2);

  // Device 1's signed cookie cache stays valid for up to 5 minutes; drop it to see the real session state now
  const context = studentPage.context();
  const cookies = await context.cookies();
  await context.clearCookies();
  await context.addCookies(cookies.filter((c) => !c.name.includes("session_data")));
  await studentPage.goto("/dashboard");
  await studentPage.waitForURL((u) => u.pathname === "/login");

  // The newer devices are still logged in
  await second.goto("/account");
  await expect(second.getByRole("heading", { name: /Logged-in devices \(2\)/ })).toBeVisible();
});
