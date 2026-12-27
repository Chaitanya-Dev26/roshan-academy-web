/**
 * The whole payment flow against a pretend Razorpay and an empty database that this file creates and removes:
 *   npm run test:payments      (needs the local database: npm run db:up)
 * It never touches `roshan`, `roshan_demo` or the live database.
 */
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import * as Sentry from "@sentry/nextjs";
import { FakeRazorpay } from "./fake-razorpay";

const DB = "roshan_payments_test";
const server = `postgres://postgres@localhost:${process.env.DEV_DB_PORT || 5433}`;
const KEY_SECRET = "the_key_secret";
const WEBHOOK_SECRET = "the_webhook_secret";
// lib/env reads these when it's first imported, so the project's own files are imported in before()
Object.assign(process.env, {
  NODE_ENV: "test",
  BETTER_AUTH_URL: "http://localhost:3000",
  BETTER_AUTH_SECRET: "x".repeat(32),
  DATABASE_URL: `${server}/${DB}`,
  RAZORPAY_KEY_ID: "rzp_test_abc",
  RAZORPAY_KEY_SECRET: KEY_SECRET,
  RAZORPAY_WEBHOOK_SECRET: WEBHOOK_SECRET,
  RESEND_API_KEY: "",
  NEXT_PUBLIC_SENTRY_DSN: "",
  PROBLEM_EMAILS: "",
});

const DAY = 24 * 60 * 60 * 1000;
const maintenance = postgres(`${server}/postgres`, { max: 1, onnotice: () => {} });
let checkout: typeof import("@/lib/checkout");
let billing: typeof import("@/lib/billing");
let access: typeof import("@/lib/access-rules");
let webhook: typeof import("@/app/api/webhooks/razorpay/route");
let database: typeof import("@/db");
let problemLib: typeof import("@/lib/problems");
let mail: typeof import("@/lib/problem-mail");
/** Everything that would have been sent to Sentry */
let mails: { message?: string; level?: string }[] = [];
let rz: FakeRazorpay;
let student: { id: string; name: string; email: string; role: string };
let reported: string[] = [];
let emails: string[] = [];
let people = 0;

before(async () => {
  await maintenance.unsafe(`drop database if exists ${DB}`);
  await maintenance.unsafe(`create database ${DB}`);
  database = await import("@/db");
  await migrate(database.db, { migrationsFolder: "db/migrations" });
  [checkout, billing, access, webhook] = await Promise.all([import("@/lib/checkout"), import("@/lib/billing"), import("@/lib/access-rules"), import("@/app/api/webhooks/razorpay/route")]);
  [problemLib, mail] = await Promise.all([import("@/lib/problems"), import("@/lib/problem-mail")]);
  Sentry.init({
    dsn: "http://key@127.0.0.1:9/1",
    defaultIntegrations: false,
    beforeSend: (e) => (mails.push(e), null),
  });
  const plans = (["starter", "pro"] as const).flatMap((tier) =>
    (["monthly", "yearly"] as const).map((interval) => ({ slug: `${tier}-${interval}`, tier, interval, name: `${tier} · ${interval}`, amountPaise: 99900, razorpayPlanId: `plan_${tier}_${interval}` })),
  );
  await database.db.insert(database.schema.plan).values(plans).onConflictDoNothing();
  // Reports to Sentry and emails are printed as well; here they're collected
  console.error = (...a: unknown[]) => void reported.push(a.map((x) => (x instanceof Error ? x.message : String(x))).join(" "));
  console.warn = () => {};
  console.info = (...a: unknown[]) => void emails.push(a.join(" "));
});

after(async () => {
  await database.db.$client.end({ timeout: 5 });
  await maintenance.unsafe(`drop database if exists ${DB}`);
  await maintenance.end();
});

beforeEach(async () => {
  rz = new FakeRazorpay(KEY_SECRET, WEBHOOK_SECRET);
  globalThis.fetch = rz.fetch as typeof fetch;
  student = await newStudent();
  await problemLib.allSaved();
  await database.db.delete(database.schema.problem);
  mail.forgetSent();
  reported = [];
  emails = [];
  mails = [];
});

async function newStudent() {
  const id = `student-${++people}`;
  const s = { id, name: "Student", email: `${id}@example.test`, role: "user" };
  await database.db.insert(database.schema.user).values({ id, name: s.name, email: s.email, emailVerified: true });
  return s;
}

const plansOf = (userId = student.id) => database.db.select().from(database.schema.subscription).where(eq(database.schema.subscription.userId, userId));
const paymentsOf = (userId = student.id) => database.db.select().from(database.schema.payment).where(eq(database.schema.payment.userId, userId));
const tierNow = async (at = new Date()) => access.resolveAccess(await plansOf(), at).tier;
/** Pretends the last check of this student's plans was a while ago */
const later = () => database.db.update(database.schema.subscription).set({ updatedAt: new Date(Date.now() - 10 * 60_000) }).where(eq(database.schema.subscription.userId, student.id));
const visitBilling = async () => (await later(), await billing.refreshPlans(student.id), billing.paidSubscriptions(student.id));

/** The browser reports back after the payment window. Paying takes a while, so the last check is never fresh by then. */
const settle = async (answer: unknown) => (await later(), checkout.settleCheckout(student.id, answer, { waitMs: 5, laterMs: [5, 5] }));

async function open(slug = "starter-monthly", who = student) {
  const t = await checkout.openCheckout(who, slug);
  assert.ok(t.ok, t.ok ? "" : t.error);
  return t.subscriptionId;
}
async function buy(slug = "starter-monthly", options?: Parameters<FakeRazorpay["pay"]>[1]) {
  const sub = await open(slug);
  const answer = rz.pay(sub, options);
  await settle(answer);
  return { sub, payment: rz.payments.get(answer.razorpay_payment_id)! };
}
const send = (make: () => Request) => webhook.POST(make());

/** The problems in the admin, e.g. ["paid-no-answer open"]. Waits until everything after the answer is done. */
async function problemsNow() {
  await new Promise((r) => setTimeout(r, 120));
  await problemLib.allSaved();
  const rows = await database.db.select().from(database.schema.problem);
  return rows.map((p) => `${p.kind} ${p.solvedAt ? "solved" : "open"}`).sort();
}
const mailed = () => mails.map((m) => /^Test: (.*)/.exec(m.message ?? "")?.[1] ?? "not in plain words");

describe("paying", () => {
  it("opens the course and saves the payment", async () => {
    const sub = await open();
    assert.equal(await tierNow(), null);
    assert.deepEqual(await settle(rz.pay(sub)), { status: "active" });
    assert.equal(await tierNow(), "starter");
    const [p, ...more] = await paymentsOf();
    assert.deepEqual([p!.amountPaise, p!.status, p!.method, more.length], [99900, "captured", "card", 0]);
    assert.deepEqual(reported, []);
  });

  it("works when Razorpay signed with another key secret, and tells us (27 Dec 2026)", async () => {
    await buy("starter-monthly", { signWith: "some other active secret" });
    assert.equal(await tierNow(), "starter");
    assert.equal((await paymentsOf()).length, 1);
    assert.equal(reported.length, 1);
    assert.match(reported[0]!, /signature doesn't match RAZORPAY_KEY_SECRET/);
  });

  it("paid, but the browser closed: Pay again leads to Billing, not to a second payment (27 Dec 2026)", async () => {
    rz.pay(await open());
    const again = await checkout.openCheckout(student, "starter-monthly");
    assert.deepEqual([again.ok, !again.ok && again.toBilling], [false, true]);
    assert.equal(rz.subs.size, 1);
    assert.equal(await tierNow(), "starter");
    assert.equal((await paymentsOf()).length, 1);
  });

  it("paid, but the browser closed: a visit to Billing is enough", async () => {
    rz.pay(await open());
    await later();
    assert.equal(await billing.refreshPlans(student.id), true); // something new, so the menu is drawn again…
    await later();
    assert.equal(await billing.refreshPlans(student.id), false); // …but only once
    assert.equal((await plansOf())[0]!.status, "active");
    assert.equal((await paymentsOf()).length, 1);
  });

  it("saves the payment from the bill if Razorpay won't show its details", async () => {
    rz.broken = [{ path: "GET /payments/", status: 400, description: "Access Denied" }];
    await buy();
    assert.equal(await tierNow(), "starter");
    assert.deepEqual((await paymentsOf()).map((p) => [p.amountPaise, p.status, p.method]), [[99900, "captured", null]]);
    assert.ok(reported.some((r) => r.includes("Access Denied")));
    assert.deepEqual([await problemsNow(), mailed()], [["bill-unreadable open"], []]);
    rz.broken = [];
    await visitBilling();
    assert.deepEqual((await paymentsOf()).map((p) => p.method), ["card"]);
  });

  it("opens the course even if Razorpay won't show the bills", async () => {
    rz.broken = [{ path: "GET /invoices", status: 500 }];
    await buy();
    assert.equal(await tierNow(), "starter");
  });

  it("Razorpay needs a few seconds to start the plan (UPI): it waits", async () => {
    const sub = await open();
    const answer = rz.pay(sub);
    Object.assign(rz.subs.get(sub)!, { status: "created" });
    let asked = 0;
    rz.meanwhile = (request) => {
      if (request === `GET /subscriptions/${sub}` && ++asked === 3) rz.subs.get(sub)!.status = "active";
    };
    assert.deepEqual(await settle(answer), { status: "active" });
    assert.equal(await tierNow(), "starter");
  });

  it("Razorpay needs minutes: no access yet, and Billing opens it later", async () => {
    const sub = await open();
    const answer = rz.pay(sub);
    for (const status of ["created", "authenticated"]) {
      rz.subs.get(sub)!.status = status;
      assert.deepEqual(await settle(answer), { status });
      assert.equal(await tierNow(), null, status);
    }
    assert.equal((await checkout.openCheckout(student, "pro-monthly")).ok, false); // nothing else to buy meanwhile
    rz.subs.get(sub)!.status = "active";
    await visitBilling();
    assert.equal(await tierNow(), "starter");
  });

  it("answers from Razorpay that can't be read change nothing", async () => {
    const { sub } = await buy();
    const before = await plansOf();
    rz.garbage = ["GET /subscriptions"];
    await visitBilling();
    rz.garbage = ["GET /invoices"];
    await visitBilling();
    assert.deepEqual([(await plansOf())[0]!.status, (await plansOf())[0]!.currentEnd], [before[0]!.status, before[0]!.currentEnd]);
    rz.garbage = ["/cancel"];
    assert.match((await checkout.cancelPlanOf(student, before[0]!.id)).error!, /couldn't cancel/);
    assert.equal(rz.calls.some((c) => c.includes("undefined")), false);
    rz.garbage = [];
    await visitBilling();
    assert.equal(rz.subs.get(sub)!.status, "cancelled");
  });

  it("the database drops out in the middle: nothing is half saved, and Billing puts it right", async () => {
    const answer = rz.pay(await open());
    let cut = 0;
    rz.meanwhile = async (request) => {
      if (request.startsWith("GET /invoices") && !cut++) await maintenance`select pg_terminate_backend(pid) from pg_stat_activity where datname = ${DB}`;
    };
    await settle(answer);
    assert.equal(cut > 0, true);
    await visitBilling();
    assert.deepEqual([await tierNow(), (await paymentsOf()).length], ["starter", 1]);
  });

  it("Razorpay is down while paying: no crash, and Billing puts it right", async () => {
    const answer = rz.pay(await open());
    rz.broken = [{ path: "/", status: 0 }];
    assert.deepEqual(await settle(answer), { status: "unknown" });
    assert.equal((await visitBilling())[0]!.status, "created");
    rz.broken = [];
    await visitBilling();
    assert.equal(await tierNow(), "starter");
  });
});

describe("cheating", () => {
  it("a made-up 'paid' answer opens nothing, and can't fill Sentry", async () => {
    const sub = await open();
    const result = await settle({ razorpay_payment_id: "pay_fake", razorpay_subscription_id: sub, razorpay_signature: "f".repeat(64) });
    assert.equal(result.status, "created");
    assert.equal(await tierNow(), null);
    assert.equal((await paymentsOf()).length, 0);
    assert.deepEqual(reported, []);
  });

  it("another student's payment can't be claimed", async () => {
    const other = await newStudent();
    const answer = rz.pay(await open("pro-monthly", other));
    assert.deepEqual(await settle(answer), { status: "unknown" });
    const mine = await open();
    assert.equal((await settle({ ...answer, razorpay_subscription_id: mine })).status, "created");
    assert.equal(await tierNow(), null);
  });

  it("another student's plan can't be cancelled", async () => {
    await buy();
    const [plan] = await plansOf();
    const other = await newStudent();
    assert.deepEqual(await checkout.cancelPlanOf(other, plan!.id), { error: "Unknown plan" });
    assert.equal(rz.subs.get(plan!.razorpaySubscriptionId!)!.status, "active");
  });

  it("nonsense from the browser is refused", async () => {
    for (const input of [null, "x", {}, { razorpay_payment_id: 1 }, { razorpay_payment_id: "a", razorpay_subscription_id: { $ne: 1 }, razorpay_signature: "b" }]) assert.deepEqual(await settle(input), { status: "unknown" });
    assert.equal((await checkout.openCheckout(student, "free-forever")).ok, false);
    assert.deepEqual(await checkout.cancelPlanOf(student, "1 or 1=1"), { error: "Unknown plan" });
  });
});

describe("only one checkout at a time", () => {
  it("a double click opens one", async () => {
    const [a, b, c] = await Promise.all([open(), open(), open()]);
    assert.equal(a, b);
    assert.equal(b, c);
    assert.equal(rz.subs.size, 1);
  });

  it("two tabs with different plans: only one can be paid", async () => {
    await Promise.all([open("starter-monthly"), open("pro-monthly")]);
    assert.deepEqual([...rz.subs.values()].map((s) => s.status).sort(), ["cancelled", "created"]);
  });

  it("changing your mind closes the first one", async () => {
    const starter = await open("starter-monthly");
    const pro = await open("pro-monthly");
    assert.throws(() => rz.pay(starter), /refuses/);
    await settle(rz.pay(pro));
    assert.equal(await tierNow(), "pro");
  });

  it("paid in the first tab at the very moment the second tab closes it: no second payment, and the paid time counts", async () => {
    const starter = await open("starter-monthly");
    rz.meanwhile = (request) => {
      if (request === `POST /subscriptions/${starter}/cancel` && rz.subs.get(starter)!.status === "created") rz.pay(starter);
    };
    const second = await checkout.openCheckout(student, "pro-monthly");
    assert.deepEqual([second.ok, !second.ok && second.toBilling, rz.subs.size], [false, true, 1]);
    assert.equal(await tierNow(), "starter");
    assert.equal((await paymentsOf()).length, 1);
  });

  it("after a price change, the old price can't be paid any more", async () => {
    const before = await open();
    const { plan } = database.schema;
    await database.db.update(plan).set({ razorpayPlanId: "plan_new_price" }).where(eq(plan.slug, "starter-monthly"));
    const now = await open();
    await database.db.update(plan).set({ razorpayPlanId: "plan_starter_monthly" }).where(eq(plan.slug, "starter-monthly"));
    assert.notEqual(before, now);
    assert.equal(rz.subs.get(now)!.plan_id, "plan_new_price");
    assert.equal(rz.subs.get(before)!.status, "cancelled");
  });

  it("an unpaid checkout runs out after a day", async () => {
    const sub = await open();
    const left = rz.subs.get(sub)!.expire_by! * 1000 - Date.now();
    assert.ok(left > 23.9 * 60 * 60 * 1000 && left <= DAY);
    await database.db.update(database.schema.subscription).set({ createdAt: new Date(Date.now() - 1.1 * DAY) }).where(eq(database.schema.subscription.userId, student.id));
    rz.subs.get(sub)!.status = "expired";
    assert.equal((await visitBilling())[0]!.status, "expired");
  });

  it("a payment in the last minute of that day still counts when Billing is opened later", async () => {
    rz.pay(await open());
    await database.db.update(database.schema.subscription).set({ createdAt: new Date(Date.now() - 1.1 * DAY) }).where(eq(database.schema.subscription.userId, student.id));
    await visitBilling();
    assert.equal(await tierNow(), "starter");
  });

  it("no second plan while one is running, not even a cancelled one with days left", async () => {
    await buy();
    assert.equal((await checkout.openCheckout(student, "pro-monthly")).ok, false);
    await checkout.cancelPlanOf(student, (await plansOf())[0]!.id);
    assert.equal((await checkout.openCheckout(student, "pro-monthly")).ok, false);
    assert.equal(rz.subs.size, 1);
  });

  it("Razorpay is down: a clear message, and nothing is left behind", async () => {
    rz.broken = [{ path: "/", status: 0 }];
    const t = await checkout.openCheckout(student, "starter-monthly");
    assert.match(t.ok ? "" : t.error, /Nothing was charged/);
    assert.equal((await plansOf()).length, 0);
  });

  it("Razorpay's answer to a new checkout gets lost: the next try works, and only that one is ever shown", async () => {
    rz.lost = ["POST /subscriptions"];
    assert.equal((await checkout.openCheckout(student, "starter-monthly")).ok, false);
    rz.lost = [];
    const sub = await open();
    assert.equal(rz.subs.size, 2); // the first one stays unpaid and runs out by itself
    await settle(rz.pay(sub));
    assert.deepEqual([(await plansOf()).length, await tierNow()], [1, "starter"]);
  });

  it("too many requests at Razorpay: a clear message", async () => {
    rz.broken = [{ path: "POST /subscriptions", status: 429, description: "Too many requests" }];
    const t = await checkout.openCheckout(student, "starter-monthly");
    assert.match(t.ok ? "" : t.error, /try again in a minute/);
  });

  it("checkouts made with the other keys (test or live) don't get in the way", async () => {
    const old = await open();
    rz.subs.delete(old);
    await open();
    assert.deepEqual((await plansOf()).map((s) => s.status).sort(), ["created", "expired"]);
  });
});

describe("cancelling", () => {
  it("Razorpay stops at once, and the student keeps the time they paid for", async () => {
    const { sub } = await buy();
    const paidUntil = rz.subs.get(sub)!.current_end! * 1000;
    assert.deepEqual(await checkout.cancelPlanOf(student, (await plansOf())[0]!.id), { done: true });
    assert.equal(rz.subs.get(sub)!.status, "cancelled");
    const [s] = await plansOf();
    assert.deepEqual([s!.status, s!.cancelAtPeriodEnd], ["cancelled", true]);
    assert.equal(await tierNow(new Date(paidUntil - 1000)), "starter");
    assert.equal(await tierNow(new Date(paidUntil + DAY)), null);
    assert.equal((await paymentsOf())[0]!.status, "captured"); // no refund
    assert.equal(emails.length, 1);
    assert.match(emails[0]!, /You can watch your modules until \d+ \w+ \d{4}, and you won't be charged again. The time you've already paid for isn't refunded/);
    // Clicking twice, or Razorpay's own message about it, changes nothing and sends no second email
    assert.deepEqual(await checkout.cancelPlanOf(student, s!.id), { done: true });
    await send(rz.webhook("subscription.cancelled", { sub }));
    assert.equal(emails.length, 1);
    assert.equal((await plansOf())[0]!.currentEnd!.getTime(), s!.currentEnd!.getTime());
  });

  it("during a failed renewal: ends now, and Razorpay stops trying", async () => {
    const { sub } = await buy("starter-monthly", { at: Date.now() - 30.5 * DAY });
    rz.failRenewal(sub);
    await visitBilling();
    assert.equal(await tierNow(), "starter"); // still trying
    await checkout.cancelPlanOf(student, (await plansOf())[0]!.id);
    assert.equal(rz.subs.get(sub)!.status, "cancelled");
    assert.equal(await tierNow(new Date(Date.now() + DAY)), null);
  });

  it("Razorpay is down: says so, and the plan stays as it was", async () => {
    await buy();
    rz.broken = [{ path: "/cancel", status: 502 }];
    const [s] = await plansOf();
    assert.match((await checkout.cancelPlanOf(student, s!.id)).error!, /couldn't cancel/);
    assert.equal((await plansOf())[0]!.cancelAtPeriodEnd, false);
    assert.equal(emails.length, 0);
    rz.broken = [];
    assert.deepEqual(await checkout.cancelPlanOf(student, s!.id), { done: true });
  });

  it("cancelled at Razorpay, but the answer gets lost: an error now, and Billing shows it right after", async () => {
    const { sub } = await buy();
    const [s] = await plansOf();
    rz.lost = ["/cancel"];
    assert.match((await checkout.cancelPlanOf(student, s!.id)).error!, /try again/);
    assert.equal(rz.subs.get(sub)!.status, "cancelled");
    rz.lost = [];
    await send(rz.webhook("subscription.cancelled", { sub }));
    assert.deepEqual([(await plansOf())[0]!.status, await tierNow(), emails.length], ["cancelled", "starter", 1]);
    assert.deepEqual(await checkout.cancelPlanOf(student, s!.id), { done: true }); // trying again is fine too
    assert.equal(emails.length, 1);
  });

  it("cancelled by hand in Razorpay's dashboard: one email, and the paid time stays", async () => {
    const { sub } = await buy();
    rz.subs.get(sub)!.status = "cancelled";
    await Promise.all([send(rz.webhook("subscription.cancelled", { sub })), send(rz.webhook("subscription.cancelled", { sub }))]);
    assert.deepEqual([(await plansOf())[0]!.status, await tierNow()], ["cancelled", "starter"]);
    assert.equal(emails.length, 1);
  });

  it("a plan Razorpay doesn't know (made with other keys): doesn't claim it's cancelled, and tells us", async () => {
    const { sub } = await buy();
    rz.subs.delete(sub);
    const [s] = await plansOf();
    assert.match((await checkout.cancelPlanOf(student, s!.id)).error!, /contact us/);
    assert.deepEqual([(await plansOf())[0]!.status, emails.length], ["active", 0]);
    assert.match(reported.join(), /doesn't know sub_\d+ with the current keys/);
  });

  it("after the paid time they can buy again", async () => {
    await buy("starter-monthly", { at: Date.now() - 40 * DAY });
    await checkout.cancelPlanOf(student, (await plansOf())[0]!.id);
    assert.equal(await tierNow(), null);
    await buy("pro-monthly");
    assert.equal(await tierNow(), "pro");
  });
});

describe("money that goes back", () => {
  it("a refund ends the access, corrects the income and stops the plan", async () => {
    const { sub, payment } = await buy();
    rz.refund(payment.id);
    assert.equal((await send(rz.webhook("refund.processed", { payment }))).status, 200);
    assert.equal(await tierNow(), null);
    assert.equal((await paymentsOf())[0]!.status, "refunded");
    assert.equal(rz.subs.get(sub)!.status, "cancelled");
    // An older message that arrives late doesn't bring it back
    await send(rz.webhook("subscription.charged", { sub, payment: { ...payment, status: "captured", amount_refunded: 0 } }));
    assert.deepEqual([(await paymentsOf())[0]!.status, await tierNow()], ["refunded", null]);
    await buy();
    assert.equal(await tierNow(), "starter"); // and they can buy again
  });

  it("a refund is also noticed without a webhook, for a cancelled plan too", async () => {
    const { payment } = await buy();
    await checkout.cancelPlanOf(student, (await plansOf())[0]!.id);
    assert.equal(await tierNow(), "starter");
    rz.refund(payment.id);
    await visitBilling();
    assert.equal(await tierNow(), null);
  });

  it("a lost dispute with the bank counts like a refund", async () => {
    const { sub, payment } = await buy();
    await send(rz.webhook("payment.dispute.lost", { payment }));
    assert.deepEqual([(await paymentsOf())[0]!.status, await tierNow(), rz.subs.get(sub)!.status], ["chargeback", null, "cancelled"]);
    // Razorpay itself still calls the payment captured. Its next message must not give the access back.
    await send(rz.webhook("subscription.cancelled", { sub }));
    assert.deepEqual([(await paymentsOf())[0]!.status, await tierNow()], ["chargeback", null]);
  });

  it("a refund that failed, or a dispute we won, changes nothing", async () => {
    const { payment } = await buy();
    for (const event of ["refund.created", "refund.failed", "payment.dispute.created", "payment.dispute.won", "payment.dispute.closed"]) assert.equal((await send(rz.webhook(event, { payment }))).status, 200);
    assert.deepEqual([(await paymentsOf())[0]!.status, await tierNow()], ["captured", "starter"]);
  });

  it("a refund for an older month, or for part of a payment, doesn't lock anyone out", async () => {
    const { sub, payment } = await buy("starter-monthly", { at: Date.now() - 30 * DAY });
    const renewal = rz.charge(sub);
    rz.refund(payment.id);
    rz.refund(renewal.id, 100);
    await send(rz.webhook("refund.processed", { payment }));
    assert.equal(await tierNow(), "starter");
    assert.equal(rz.subs.get(sub)!.status, "active");
  });
});

describe("renewals", () => {
  it("fails for days, locks, and opens again when the student pays", async () => {
    const { sub } = await buy("starter-monthly", { at: Date.now() - 33.5 * DAY });
    rz.failRenewal(sub);
    await send(rz.webhook("subscription.pending", { sub }));
    assert.equal(await tierNow(), null); // more than 3 days over the paid time
    rz.subs.get(sub)!.status = "halted";
    await send(rz.webhook("subscription.halted", { sub }));
    assert.deepEqual([(await plansOf())[0]!.status, await tierNow(), emails.length], ["halted", null, 2]);
    const payment = rz.charge(sub);
    await send(rz.webhook("subscription.charged", { sub, payment }));
    assert.deepEqual([(await plansOf())[0]!.status, await tierNow(), (await paymentsOf()).length], ["active", "starter", 2]);
  });

  it("a stopped plan (halted) doesn't keep anyone from buying again, and can't be charged any more", async () => {
    const { sub } = await buy("starter-monthly", { at: Date.now() - 40 * DAY });
    rz.failRenewal(sub);
    rz.subs.get(sub)!.status = "halted";
    await buy("pro-monthly");
    assert.equal(rz.subs.get(sub)!.status, "cancelled");
    assert.equal(await tierNow(), "pro");
  });

  it("paused and resumed in Razorpay's dashboard", async () => {
    const { sub } = await buy();
    rz.subs.get(sub)!.status = "paused";
    await send(rz.webhook("subscription.paused", { sub }));
    assert.equal(await tierNow(), null);
    rz.subs.get(sub)!.status = "active";
    await send(rz.webhook("subscription.resumed", { sub }));
    assert.equal(await tierNow(), "starter");
  });

  it("after the last renewal (10 years) the paid time still counts", async () => {
    const { sub } = await buy();
    rz.subs.get(sub)!.status = "completed";
    await send(rz.webhook("subscription.completed", { sub }));
    assert.equal(await tierNow(), "starter");
    assert.equal(await tierNow(new Date(Date.now() + 32 * DAY)), null);
  });
});

describe("webhooks", () => {
  it("a renewal moves the date and saves the payment", async () => {
    const { sub } = await buy("starter-monthly", { at: Date.now() - 30 * DAY });
    const renewal = rz.charge(sub);
    await send(rz.webhook("subscription.charged", { sub, payment: renewal }));
    assert.equal((await paymentsOf()).length, 2);
    assert.equal((await plansOf())[0]!.currentEnd!.getTime(), rz.subs.get(sub)!.current_end! * 1000);
  });

  it("a wrong secret is refused, and we hear about it", async () => {
    const sub = await open();
    rz.pay(sub);
    assert.equal((await send(rz.webhook("subscription.activated", { sub, signWith: "wrong" }))).status, 401);
    assert.equal(await tierNow(), null);
    assert.match(reported.join(), /doesn't match RAZORPAY_WEBHOOK_SECRET/);
    reported = [];
    assert.equal((await send(rz.webhook("subscription.activated", { sub: "sub_unknown", signWith: "wrong" }))).status, 401);
    assert.deepEqual(reported, []);
  });

  it("if Razorpay is down, it fails loudly so that Razorpay sends it again", async () => {
    const sub = await open();
    rz.pay(sub);
    const message = rz.webhook("subscription.activated", { sub });
    rz.broken = [{ path: "/", status: 500 }];
    assert.equal((await send(message)).status, 500);
    rz.broken = [{ path: "GET /invoices", status: 500 }];
    assert.equal((await send(message)).status, 500);
    assert.equal(await tierNow(), "starter"); // what was known is saved
    rz.broken = [];
    assert.equal((await send(message)).status, 200);
    assert.equal((await paymentsOf()).length, 1);
    assert.deepEqual(await (await send(message)).json(), { ok: true, duplicate: true });
  });

  it("many at once, in any order, end in the right state", async () => {
    const sub = await open();
    const answer = rz.pay(sub);
    const payment = rz.payments.get(answer.razorpay_payment_id)!;
    const messages = ["subscription.charged", "subscription.authenticated", "subscription.activated", "subscription.charged"].map((e) => send(rz.webhook(e, { sub, payment })));
    await Promise.all([...messages, settle(answer), billing.refreshPlans(student.id)]);
    assert.deepEqual([(await plansOf()).map((s) => s.status), (await paymentsOf()).length], [["active"], 1]);
  });

  it("a failed renewal sends one email, even if the message comes twice at the same moment", async () => {
    const { sub } = await buy("starter-monthly", { at: Date.now() - 30.5 * DAY });
    rz.failRenewal(sub);
    const message = rz.webhook("subscription.pending", { sub });
    await Promise.all([send(message), send(message)]);
    assert.equal(emails.length, 1);
    assert.match(emails[0]!, /payment didn't go through/);
  });

  it("messages about other things and other people's subscriptions are ignored", async () => {
    assert.equal((await (await send(rz.webhook("payment.captured", {}))).json()).ignored, "payment.captured");
    assert.equal((await (await send(rz.webhook("subscription.charged", { sub: "sub_not_ours" }))).json()).ignored, "unknown subscription");
  });
});

it("a yearly plan whose payment is too old to look up stays as it is", async () => {
  const { sub } = await buy("starter-yearly", { at: Date.now() - 200 * DAY });
  Object.assign(rz.subs.get(sub)!, { current_end: Math.floor((Date.now() + 165 * DAY) / 1000) });
  rz.invoices[0]!.billing_end = rz.subs.get(sub)!.current_end;
  rz.calls = [];
  reported = [];
  await visitBilling();
  assert.equal(await tierNow(), "starter");
  assert.equal(rz.calls.some((c) => c.startsWith("GET /payments")), false);
  assert.deepEqual(reported, []);
});

describe("problems: what the admin sees, and what is emailed", () => {
  const check = async (inAdmin: string[], sent: (string | RegExp)[]) => {
    assert.deepEqual(await problemsNow(), inAdmin);
    assert.equal(mails.length, sent.length, mailed().join());
    sent.forEach((s, i) => assert.match(mailed()[i]!, new RegExp(s)));
    // The student's name and email never leave our server
    for (const m of mails) assert.doesNotMatch(JSON.stringify(m), /@example\.test/);
    for (const m of mails) assert.equal(m.level, "error");
  };
  const down = (body: object, event = "payment.downtime.started") => send(rz.webhook(event, { more: { "payment.downtime": { entity: { id: "down_1", status: "started", severity: "high", ...body } } } }));

  it("a payment that works leaves nothing", async () => {
    await buy();
    await check([], []);
  });
  it("paid, but Razorpay doesn't answer: one email, closed when the plan opens", async () => {
    const answer = rz.pay(await open());
    rz.broken = [{ path: "/", status: 0 }];
    await settle(answer);
    await check(["paid-no-answer open"], ["A student paid, but Razorpay isn't answering"]);
    assert.match(mails[0]!.message!, /₹999 for starter · monthly[\s\S]*Who: http:\/\/localhost:3000\/admin\/students\/student-\d+[\s\S]*GET \/subscriptions\/sub_\d+ got no answer/);
    rz.broken = [];
    await visitBilling();
    await check(["paid-no-answer solved"], ["A student paid"]);
  });
  it("paid, but not confirmed after a minute", async () => {
    const sub = await open();
    const answer = rz.pay(sub);
    rz.subs.get(sub)!.status = "created";
    await settle(answer);
    await check(["paid-unconfirmed open"], ["hasn't confirmed it yet"]);
  });
  it("confirmed within the minute, or a made-up payment: nothing", async () => {
    const sub = await open();
    const answer = rz.pay(sub);
    rz.subs.get(sub)!.status = "created";
    let asked = 0;
    rz.meanwhile = (r) => void (r === `GET /subscriptions/${sub}` && ++asked === 5 && (rz.subs.get(sub)!.status = "active"));
    await settle(answer);
    await check([], []);
    student = await newStudent();
    await settle({ razorpay_payment_id: "pay_fake", razorpay_subscription_id: await open(), razorpay_signature: "f".repeat(64) });
    await check([], []);
  });
  it("another key signed it", async () => {
    await buy("starter-monthly", { signWith: "other" });
    await check(["paid-other-key open"], ["signed the payment with another key"]);
  });
  it("Razorpay is down when buying, and closes by itself", async () => {
    rz.broken = [{ path: "/", status: 503 }];
    await checkout.openCheckout(student, "starter-monthly");
    await check(["buy-no-answer open"], ["wanted to buy a plan, but Razorpay isn't answering"]);
    rz.broken = [];
    await open();
    await check(["buy-no-answer solved"], ["wanted to buy"]);
  });
  it("Razorpay refuses the plan, or our keys", async () => {
    rz.broken = [{ path: "/", status: 400, description: "The id provided does not exist" }];
    await checkout.openCheckout(student, "starter-monthly");
    rz.broken = [{ path: "/", status: 401, description: "Authentication failed" }];
    await checkout.openCheckout(student, "starter-monthly");
    await check(["buy-refused open", "razorpay-keys open"], ["Razorpay refused", "doesn't accept the website's keys"]);
  });
  it("a declined payment is only in the admin, counts once per payment, and closes when they pay", async () => {
    const sub = await open();
    const p = rz.fail(sub, "bank_technical_error");
    await checkout.checkFailedPayment(student.id, sub, p.id);
    await problemsNow();
    await send(rz.webhook("payment.failed", { payment: p }));
    await check(["payment-failed open"], []);
    const [row] = await database.db.select().from(database.schema.problem);
    assert.deepEqual([row!.times, row!.details.reason, row!.details.method], [1, "Their bank or UPI app had a technical problem.", "UPI"]);
    await settle(rz.pay(sub));
    await check(["payment-failed solved"], []);
    // The message about the first try arrives late: it isn't a failed renewal
    await send(rz.webhook("payment.failed", { payment: p }));
    await check(["payment-failed solved"], []);
  });
  it("another student's failed payment can't be reported", async () => {
    const sub = await open("starter-monthly", await newStudent());
    await checkout.checkFailedPayment(student.id, sub, rz.fail(sub, "payment_failed").id);
    await check([], []);
  });
  it("UPI is down at Razorpay: noticed from a failed payment too", async () => {
    rz.downtimes = [{ id: "down_9", method: "upi", status: "started", severity: "high", instrument: { vpa_handle: "ALL" } }];
    const sub = await open();
    await checkout.checkFailedPayment(student.id, sub, rz.fail(sub, "payment_failed").id);
    await check(["pay-method-down open", "payment-failed open"], ["UPI payments aren't working at Razorpay"]);
  });
  it("Razorpay tells us that UPI or one app is down, and when it's over", async () => {
    await down({ method: "upi", instrument: { vpa_handle: "ALL" } });
    await down({ id: "down_2", method: "upi", instrument: { psp: "phonepe" } });
    await down({ id: "down_3", method: "netbanking", instrument: { bank: "VIJB" } });
    await check(["pay-method-down open", "pay-method-problems open"], ["UPI payments"]);
    await down({ method: "upi" }, "payment.downtime.resolved");
    await check(["pay-method-down solved", "pay-method-problems open"], ["UPI payments"]);
  });
  it("three different students can't pay within an hour", async () => {
    for (let i = 0; i < 3; i++) {
      student = await newStudent();
      await checkout.windowBlocked(student.id, "starter-monthly");
      await problemsNow();
    }
    await check(["many-failed open", "window-blocked open", "window-blocked open", "window-blocked open"], ["Several students couldn't pay"]);
  });
  it("three wrong codes are the students' own mistakes", async () => {
    for (let i = 0; i < 3; i++) {
      student = await newStudent();
      const sub = await open();
      await checkout.checkFailedPayment(student.id, sub, rz.fail(sub, "incorrect_otp", "card").id);
    }
    await check(["payment-failed open", "payment-failed open", "payment-failed open"], []);
  });
  it("cancelling fails, then works", async () => {
    await buy();
    const [s] = await plansOf();
    rz.broken = [{ path: "/cancel", status: 502 }];
    await checkout.cancelPlanOf(student, s!.id);
    await check(["cancel-no-answer open"], ["Their plan is still running"]);
    rz.broken = [];
    await checkout.cancelPlanOf(student, s!.id);
    await check(["cancel-no-answer solved"], ["still running"]);
  });
  it("cancelling a plan Razorpay doesn't know", async () => {
    rz.subs.delete((await buy()).sub);
    await checkout.cancelPlanOf(student, (await plansOf())[0]!.id);
    await check(["cancel-unknown open"], ["Please cancel it in Razorpay by hand"]);
  });
  it("refunded, but the plan can't be stopped", async () => {
    const { payment } = await buy();
    rz.refund(payment.id);
    rz.broken = [{ path: "/cancel", status: 500 }];
    await send(rz.webhook("refund.processed", { payment }));
    await check(["refund-still-running open"], ["They could be charged again"]);
    rz.broken = [];
    await visitBilling();
    await check(["refund-still-running solved"], ["charged again"]);
  });
  it("a dispute: opened, then lost", async () => {
    const { payment } = await buy();
    const more = { dispute: { entity: { id: "disp_1", respond_by: 1798900000 } } };
    await send(rz.webhook("payment.dispute.created", { payment, more }));
    await check(["dispute-open open"], ["told their bank that a payment was wrong"]);
    assert.match(mails[0]!.message!, /answer before 2 Jan 2027/);
    await send(rz.webhook("payment.dispute.lost", { payment, more }));
    await check(["dispute-lost open", "dispute-open solved"], ["told their bank"]);
  });
  it("a renewal fails, then stops, then is paid", async () => {
    const { sub } = await buy("starter-monthly", { at: Date.now() - 30.5 * DAY });
    rz.failRenewal(sub);
    await send(rz.webhook("payment.failed", { payment: rz.fail(sub, "insufficient_funds", "card") }));
    await problemsNow();
    await send(rz.webhook("subscription.pending", { sub }));
    await check(["renewal-failed open"], []);
    const [row] = await database.db.select().from(database.schema.problem);
    assert.deepEqual([row!.times, row!.details.reason], [1, "There wasn't enough money in their account."]);
    rz.subs.get(sub)!.status = "halted";
    await send(rz.webhook("subscription.halted", { sub }));
    await check(["renewal-failed solved", "renewal-stopped open"], []);
    await send(rz.webhook("subscription.charged", { sub, payment: rz.charge(sub) }));
    await check(["renewal-failed solved", "renewal-stopped solved"], []);
  });
  it("two running plans", async () => {
    await buy();
    await database.db.insert(database.schema.subscription).values({ userId: student.id, tier: "pro", provider: "razorpay", status: "created", razorpaySubscriptionId: "sub_second" });
    rz.subs.set("sub_second", { ...[...rz.subs.values()][0]!, id: "sub_second", status: "active" });
    await visitBilling();
    await check(["two-plans open"], ["paying for two plans"]);
  });
  it("the webhook secret is wrong, then right", async () => {
    const { sub } = await buy();
    await send(rz.webhook("subscription.charged", { sub, signWith: "wrong" }));
    await check(["webhook-secret open"], ["webhook secret is wrong"]);
    await send(rz.webhook("subscription.charged", { sub }));
    await check(["webhook-secret solved"], ["webhook secret"]);
  });
  it("a message we can't finish is only in the admin, and closes with the repeat", async () => {
    const { sub } = await buy();
    const message = rz.webhook("subscription.charged", { sub });
    rz.broken = [{ path: "/", status: 500 }];
    await send(message);
    await send(message);
    await check(["webhook-incomplete open"], []);
    rz.broken = [];
    await send(message);
    await check(["webhook-incomplete solved"], []);
  });
  it("money for a plan we don't have, but only if it was bought here", async () => {
    const payment = { ...(await buy()).payment, id: "pay_unknown" };
    await send(rz.webhook("subscription.charged", { sub: "sub_gone", payment, notes: { site: "elsewhere.example" } }));
    await send(rz.webhook("subscription.charged", { sub: "sub_gone2", payment, notes: [] }));
    await check([], []);
    await send(rz.webhook("subscription.charged", { sub: "sub_gone", payment, notes: { site: checkout.SITE } }));
    await check(["paid-unknown open"], ["the website doesn't know"]);
  });
  it("Billing while Razorpay is down is only in the admin", async () => {
    await buy();
    rz.broken = [{ path: "/", status: 0 }];
    await visitBilling();
    await check(["billing-no-answer open"], []);
  });
  it("a long outage sends the same thing once in ten minutes, and the admin counts all", async () => {
    rz.broken = [{ path: "/", status: 0 }];
    for (let i = 0; i < 5; i++) {
      await checkout.openCheckout(student, "starter-monthly");
      await problemsNow();
    }
    await check(["buy-no-answer open"], ["isn't answering"]);
    assert.equal((await database.db.select().from(database.schema.problem))[0]!.times, 5);
    assert.equal(mail.sentLately("x", 0), false);
    assert.equal(mail.sentLately("x", 599_999), true);
    assert.equal(mail.sentLately("x", 600_000), false);
  });
  it("the database is down: in plain words, however deep the reason is hidden", async () => {
    const e = new Error("Failed query: select 1\nparams: secret@example.test", { cause: Object.assign(new Error("read ECONNRESET"), { code: "ECONNRESET" }) });
    problemLib.tellError(new Error("page", { cause: e }), "GET /billing");
    await check([], ["The database isn't answering"]);
    assert.equal(mail.databaseIsDown(new Error("duplicate key", { cause: Object.assign(new Error(), { code: "23505" }) })), false);
  });
});
