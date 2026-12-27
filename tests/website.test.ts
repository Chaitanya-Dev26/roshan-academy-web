/**
 * Problems with videos, emails, logging in and crashes, against a pretend Bunny, Resend and Google and an empty database
 * that this file creates and removes:
 *   npm run test:website      (needs the local database: npm run db:up)
 * It never touches `roshan`, `roshan_demo` or the live database.
 */
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import * as Sentry from "@sentry/nextjs";

const DB = "roshan_website_test";
const SITE = "http://localhost:3000";
const server = `postgres://postgres@localhost:${process.env.DEV_DB_PORT || 5433}`;
Object.assign(process.env, {
  NODE_ENV: "test",
  BETTER_AUTH_URL: SITE,
  BETTER_AUTH_SECRET: "x".repeat(32),
  DATABASE_URL: `${server}/${DB}`,
  RAZORPAY_KEY_ID: "",
  RAZORPAY_KEY_SECRET: "",
  RESEND_API_KEY: "re_test",
  GOOGLE_CLIENT_ID: "google-id",
  GOOGLE_CLIENT_SECRET: "google-secret",
  BUNNY_STREAM_LIBRARY_ID: "4711",
  BUNNY_STREAM_API_KEY: "bunny-key",
  BUNNY_STREAM_READ_ONLY_KEY: "bunny-read",
  BUNNY_STREAM_TOKEN_KEY: "bunny-token",
  NEXT_PUBLIC_SENTRY_DSN: "",
  PROBLEM_EMAILS: "",
  DEMO_DB: "",
});

const maintenance = postgres(`${server}/postgres`, { max: 1, onnotice: () => {} });
let database: typeof import("@/db");
let problems: typeof import("@/lib/problems");
let mail: typeof import("@/lib/problem-mail");
let login: typeof import("@/app/api/auth/[...all]/route");
let bunnyHook: typeof import("@/app/api/webhooks/bunny/route");
let reportRoute: typeof import("@/app/api/report/route");
let crash: typeof import("@/lib/crash");
let mails: { message?: string; level?: string; exception?: unknown }[] = [];
/** What the services answer, by a part of the address. No answer at all: null */
let answers: Record<string, { status: number; body?: unknown } | null> = {};
let lessonId = "";
let n = 0;

before(async () => {
  await maintenance.unsafe(`drop database if exists ${DB}`);
  await maintenance.unsafe(`create database ${DB}`);
  database = await import("@/db");
  await migrate(database.db, { migrationsFolder: "db/migrations" });
  [problems, mail, login, bunnyHook, reportRoute, crash] = await Promise.all([
    import("@/lib/problems"),
    import("@/lib/problem-mail"),
    import("@/app/api/auth/[...all]/route"),
    import("@/app/api/webhooks/bunny/route"),
    import("@/app/api/report/route"),
    import("@/lib/crash"),
  ]);
  Sentry.init({ dsn: "http://key@127.0.0.1:9/1", defaultIntegrations: false, beforeSend: (e) => (mails.push(e), null) });
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = input instanceof Request ? input.url : String(input);
    const [, answer] = Object.entries(answers).find(([part]) => url.includes(part)) ?? [];
    if (answer === undefined) throw new Error(`the test didn't expect a request to ${url}`);
    if (answer === null) throw new TypeError("fetch failed");
    return new Response(answer.body === undefined ? null : JSON.stringify(answer.body), { status: answer.status, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  for (const say of ["error", "warn", "info", "log"] as const) console[say] = () => {};
});

after(async () => {
  await database.db.$client.end({ timeout: 5 });
  await maintenance.unsafe(`drop database if exists ${DB}`);
  await maintenance.end();
});

beforeEach(async () => {
  await settled();
  const { db, schema } = database;
  await db.delete(schema.problem);
  await db.delete(schema.rateLimit);
  await db.delete(schema.courseModule);
  mail.forgetSent();
  mails = [];
  answers = { "api.resend.com": { status: 200, body: { id: "mail" } } };
  const [m] = await db.insert(schema.courseModule).values({ title: "Basics", slug: "basics", published: true, minTier: "starter", position: 1 }).returning();
  const [l] = await db.insert(schema.lesson).values({ moduleId: m!.id, title: "Reading candles", slug: "candles", published: true, isFreePreview: true, bunnyVideoId: "vid_1", videoStatus: "processing", position: 1 }).returning();
  lessonId = l!.id;
});

async function settled() {
  await new Promise((r) => setTimeout(r, 80));
  await problems.allSaved();
}
/** What the admin sees, and the first line of each email */
async function check(inAdmin: string[], sent: RegExp[]) {
  await settled();
  const rows = await database.db.select().from(database.schema.problem);
  assert.deepEqual(rows.map((p) => `${p.kind} ${p.solvedAt ? "solved" : "open"}`).sort(), inAdmin);
  // "error" is what makes Sentry send an email. The whole error is kept beside it as a warning.
  const emails = mails.filter((m) => m.level === "error").map((m) => m.message?.split("\n")[0] ?? "not in plain words");
  assert.equal(emails.length, sent.length, emails.join(" | "));
  sent.forEach((s, i) => assert.match(emails[i]!, s));
  for (const m of mails) assert.doesNotMatch(JSON.stringify(m), /@example\.test|Asha/);
  return rows;
}

const post = (path: string, body: unknown, headers: Record<string, string> = {}) => new Request(SITE + path, { method: "POST", headers: { "content-type": "application/json", origin: SITE, "x-forwarded-for": `10.0.0.${(n % 200) + 1}`, ...headers }, body: JSON.stringify(body) });
const signUp = (email: string) => login.POST(post("/api/auth/sign-up/email", { name: "Asha Rao", email, password: "a-good-password" }));
const signIn = (email: string, password = "a-good-password") => login.POST(post("/api/auth/sign-in/email", { email, password }));
/** A student who is logged in. Returns the cookie. */
async function student(role = "user") {
  const email = `asha${++n}@example.test`;
  await signUp(email);
  await database.db.update(database.schema.user).set({ emailVerified: true, role }).where(eq(database.schema.user.email, email));
  const res = await signIn(email);
  assert.equal(res.status, 200);
  const [u] = await database.db.select({ id: database.schema.user.id }).from(database.schema.user).where(eq(database.schema.user.email, email));
  await settled();
  mails = [];
  return { cookie: res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; "), id: u!.id, email };
}
const report = (body: unknown, cookie?: string) => reportRoute.POST(post("/api/report", body, cookie ? { cookie } : {}));

describe("emails", () => {
  it("the email to confirm an account can't be sent, then it can", async () => {
    answers["api.resend.com"] = { status: 403, body: { statusCode: 403, name: "validation_error", message: "You can only send testing emails to your own email address (owner@example.test)." } };
    const email = `asha${++n}@example.test`;
    assert.equal((await signUp(email)).status, 200);
    const [row] = await check(["email-failed open"], [/^Test: A student didn't get the email to confirm their account\.$/]);
    assert.ok(row!.userId);
    assert.match(row!.details.reason!, /until your domain is connected/);
    // A second student on the same day: in the admin, but no second email
    await signUp(`asha${++n}@example.test`);
    await check(["email-failed open", "email-failed open"], [/didn't get/]);
    answers["api.resend.com"] = { status: 200, body: { id: "mail" } };
    await login.POST(post("/api/auth/send-verification-email", { email }));
    await check(["email-failed open", "email-failed solved"], [/didn't get/]);
  });
  it("Resend doesn't answer", async () => {
    answers["api.resend.com"] = null;
    await signUp(`asha${++n}@example.test`);
    await check(["email-failed open"], [/didn't get the email to confirm/]);
  });
});

describe("logging in", () => {
  it("a wrong password, a taken email and too many tries are normal", async () => {
    const { email } = await student();
    for (let i = 0; i < 7; i++) await signIn(email, "wrong-password");
    await signUp(email);
    await check([], []);
  });
  it("our own error is told, and closes when someone can log in again", async () => {
    const { email } = await student();
    await database.db.$client.unsafe(`alter table "session" rename to "session_gone"`);
    try {
      assert.equal((await signIn(email)).status, 500);
    } finally {
      await database.db.$client.unsafe(`alter table "session_gone" rename to "session"`);
    }
    const [row] = await check(["login-down open"], [/^Test: Logging in or signing up isn't working\.$/]);
    assert.match(row!.technical, /session/);
    assert.equal((await signIn(email)).status, 200);
    await check(["login-down solved"], [/isn't working/]);
  });

  const google = async (query: (state: string) => string) => {
    const start = await login.POST(post("/api/auth/sign-in/social", { provider: "google", callbackURL: "/dashboard", errorCallbackURL: "/login?error=google" }));
    const state = new URL(((await start.json()) as { url: string }).url).searchParams.get("state")!;
    const cookie = start.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
    return login.GET(new Request(`${SITE}/api/auth/callback/google?${query(state)}`, { headers: { cookie } }));
  };
  it("Google refuses our secret", async () => {
    answers["googleapis.com"] = { status: 401, body: { error: "invalid_client", error_description: "Unauthorized" } };
    const res = await google((state) => `state=${state}&code=abc`);
    assert.match(res.headers.get("location") ?? "", /^\S*\/login\?error=google&/);
    await check(["google-down open"], [/^Test: Logging in with Google isn't working\.$/]);
  });
  it("closing Google's window, or a robot on that address, is normal", async () => {
    await google((state) => `state=${state}&error=access_denied`);
    await login.GET(new Request(`${SITE}/api/auth/callback/google?code=x&state=made-up`));
    await login.GET(new Request(`${SITE}/api/auth/callback/google`));
    await check([], []);
  });
});

describe("videos", () => {
  const hook = () => {
    const raw = JSON.stringify({ VideoLibraryId: 4711, VideoGuid: "vid_1", Status: 3 });
    return bunnyHook.POST(new Request(`${SITE}/api/webhooks/bunny`, { method: "POST", body: raw, headers: { "x-bunnystream-signature": createHmac("sha256", "bunny-read").update(raw).digest("hex") } }));
  };
  const bunnySays = (status: number) => (answers["video.bunnycdn.com"] = { status: 200, body: { guid: "vid_1", title: "x", status, encodeProgress: 50, length: 60, thumbnailFileName: null, availableResolutions: null } });

  it("one that can't be prepared, told once, then a better one", async () => {
    bunnySays(5);
    await hook();
    await hook();
    const [row] = await check(["video-failed open"], [/^Test: The video for “Reading candles” couldn't be prepared\.$/]);
    assert.equal(row!.times, 1);
    await database.db.update(database.schema.lesson).set({ videoStatus: "processing" });
    bunnySays(4);
    assert.equal((await hook()).status, 200);
    await check(["video-failed solved"], [/couldn't be prepared/]);
  });
  it("Bunny doesn't answer, then it does", async () => {
    answers["video.bunnycdn.com"] = null;
    assert.equal((await hook()).status, 503);
    await check(["bunny-down open"], [/^Test: The video service \(Bunny\) isn't working right now/]);
    bunnySays(3);
    await hook();
    await check(["bunny-down solved"], [/Bunny/]);
  });
  it("Bunny refuses our key", async () => {
    answers["video.bunnycdn.com"] = { status: 401, body: {} };
    await hook();
    const [row] = await check(["bunny-keys open"], [/^Test: Bunny doesn't accept the website's key/]);
    assert.doesNotMatch(row!.technical, /4711/);
  });
  it("doesn't start for one student: only in the admin. For three: an email", async () => {
    answers["player.mediadelivery.net"] = { status: 200 };
    await report({ what: "video", lessonId }, (await student()).cookie);
    await check(["video-not-starting open"], []);
    for (let i = 0; i < 2; i++) {
      const { cookie } = await student();
      await report({ what: "video", lessonId }, cookie);
      await settled();
    }
    await check(["video-not-starting open", "video-not-starting open", "video-not-starting open", "videos-down open"], [/^Test: Videos don't start for several students\.$/]);
  });
  it("Bunny refuses everyone, or the video is gone: an email after the first student", async () => {
    const { cookie } = await student();
    answers["player.mediadelivery.net"] = { status: 403 };
    await report({ what: "video", lessonId }, cookie);
    await check(["videos-down open"], [/^Test: Bunny refuses to play the videos/]);
    mail.forgetSent();
    answers["player.mediadelivery.net"] = { status: 404 };
    await report({ what: "video", lessonId }, cookie);
    await check(["video-missing open", "videos-down open"], [/refuses/, /^Test: Nobody can watch “Reading candles”/]);
  });
  it("an upload that stopped: only from an admin, only in the admin", async () => {
    await report({ what: "upload", lessonId, message: "Error: tus" }, (await student()).cookie);
    await check([], []);
    await report({ what: "upload", lessonId, message: "Error: tus" }, (await student("admin")).cookie);
    await check(["upload-stopped open"], []);
  });
});

describe("crashes", () => {
  const request = (cookie = "") => ({ path: "/billing?token=secret", method: "GET", headers: { cookie } });
  const context = (routePath: string, routeType = "render") => ({ routerKind: "App Router", routePath, routeType, renderSource: "react-server-components", revalidateReason: undefined }) as never;
  const details = () => Sentry.captureException(new Error("the whole error"));

  it("a page, with the student in the admin", async () => {
    const s = await student();
    await crash.crashed(new Error("boom"), request(s.cookie), context("/(app)/billing"), details);
    const [row] = await check(["page-crashed open"], [/^Test: The Billing page crashed\.$/]);
    assert.deepEqual([row!.userId, row!.technical], [s.id, "GET /billing: boom"]);
    assert.ok(mails.some((m) => m.level === "warning"), "the developer gets the whole error");
    assert.doesNotMatch(JSON.stringify(mails), /secret/);
  });
  it("a hundred visitors on a broken page: one email", async () => {
    for (let i = 0; i < 100; i++) await crash.crashed(new Error("boom"), request(), context("/(marketing)"), details);
    const [row] = await check(["page-crashed open"], [/^Test: The homepage crashed\.$/]);
    assert.equal(row!.times, 100);
    assert.equal(mails.length, 2);
  });
  it("a button, and something without a page", async () => {
    await crash.crashed(new Error("boom"), { ...request(), method: "POST" }, context("/(admin)/admin/content/[moduleId]", "action"), details);
    await crash.crashed(new Error("boom"), request(), context("/api/search", "route"), details);
    await check(["button-failed open", "part-failed open"], [/^Test: A button on the admin's page of a module didn't work\.$/, /^Test: The search didn't work\.$/]);
  });
  it("the database is down: said once, not as a crash of every page", async () => {
    const down = new Error("Failed query: select\nparams: asha@example.test", { cause: Object.assign(new Error("connect"), { code: "ECONNREFUSED" }) });
    for (const page of ["/(app)/billing", "/(app)/dashboard", "/api/search"]) await crash.crashed(down, request(), context(page), details);
    await check([], [/^Test: The database isn't answering/]);
  });
  it("a tab from before an update is normal", async () => {
    await crash.crashed(new Error('Failed to find Server Action "abc".'), request(), context("/(app)/billing", "action"), details);
    await check([], []);
  });
  it("in the browser", async () => {
    const { cookie, email } = await student();
    await report({ what: "page", path: "/learn/basics/candles", message: `TypeError: ${email} is odd` }, cookie);
    await report({ what: "script", path: "/billing", message: "TypeError: x" }, cookie);
    const rows = await check(["browser-error open", "page-crashed open"], [/^Test: The video page crashed\.$/]);
    assert.doesNotMatch(JSON.stringify(rows), /example\.test/);
  });
  it("nobody can use the reports to write to us", async () => {
    await report({ what: "page", path: "/YOU-HAVE-WON", message: "click here" });
    await report({ what: "video", lessonId });
    assert.equal((await reportRoute.POST(post("/api/report", { what: "page", path: "/", message: "x" }, { origin: "https://evil.example" }))).status, 403);
    assert.equal((await report({ what: "anything" })).status, 400);
    await check([], []);
    for (let i = 0; i < 20; i++) await report({ what: "page", path: "/", message: "click here" });
    const rows = await check(["page-crashed open"], [/homepage crashed/]);
    assert.equal(rows[0]!.times, 1);
    assert.doesNotMatch(JSON.stringify([rows, mails]), /click here/);
  });
});
