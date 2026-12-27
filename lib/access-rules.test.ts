// Run with: npm test   (Node's built-in test runner through tsx, no extra packages)
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isLive, lessonAccess, RENEWAL_GRACE_MS, resolveAccess, type SubscriptionLike } from "./access-rules";

const now = new Date("2026-12-16T12:00:00Z");
const days = (n: number) => new Date(now.getTime() + n * 24 * 60 * 60 * 1000);
const sub = (over: Partial<SubscriptionLike>): SubscriptionLike => ({
  tier: "pro",
  provider: "razorpay",
  status: "active",
  currentEnd: days(10),
  ...over,
});

describe("isLive", () => {
  it("active within the period gives access", () => {
    assert.equal(isLive(sub({}), now), true);
  });

  it("active paid subscription keeps access during the renewal grace period", () => {
    assert.equal(isLive(sub({ currentEnd: days(-1) }), now), true);
    assert.equal(isLive(sub({ currentEnd: new Date(now.getTime() - RENEWAL_GRACE_MS - 1) }), now), false);
  });

  it("manual grant ends exactly on its date, or never when it has no date", () => {
    assert.equal(isLive(sub({ provider: "manual", currentEnd: days(-0.01) }), now), false);
    assert.equal(isLive(sub({ provider: "manual", currentEnd: null }), now), true);
  });

  it("a paid plan without an end date gives no access: only given access can be endless", () => {
    for (const status of ["active", "pending"] as const) assert.equal(isLive(sub({ status, currentEnd: null }), now), false, status);
  });

  it("pending (Razorpay retrying a failed payment) keeps access", () => {
    assert.equal(isLive(sub({ status: "pending" }), now), true);
  });

  it("halted, paused, expired, created and authenticated give no access", () => {
    for (const status of ["halted", "paused", "expired", "created", "authenticated"] as const) {
      assert.equal(isLive(sub({ status }), now), false, status);
    }
  });

  it("cancelled keeps access only until the paid period ends", () => {
    assert.equal(isLive(sub({ status: "cancelled", currentEnd: days(5) }), now), true);
    assert.equal(isLive(sub({ status: "cancelled", currentEnd: days(-1) }), now), false);
    assert.equal(isLive(sub({ status: "cancelled", currentEnd: null }), now), false);
  });
});

describe("resolveAccess", () => {
  it("no subscriptions means no access", () => {
    assert.equal(resolveAccess([], now).tier, null);
  });

  it("highest live tier wins", () => {
    const a = resolveAccess([sub({ tier: "starter" }), sub({ tier: "mentorship", status: "halted" }), sub({ tier: "pro" })], now);
    assert.equal(a.tier, "pro");
  });

  it("same tier: the later end date wins, and no end date beats any date", () => {
    assert.deepEqual(resolveAccess([sub({ currentEnd: days(3) }), sub({ currentEnd: days(30) })], now).until, days(30));
    assert.equal(resolveAccess([sub({ currentEnd: days(30) }), sub({ provider: "manual", currentEnd: null })], now).until, null);
  });

  it("flags access that won't renew", () => {
    assert.equal(resolveAccess([sub({ status: "cancelled" })], now).endsAtPeriodEnd, true);
    assert.equal(resolveAccess([sub({})], now).endsAtPeriodEnd, false);
  });
});

describe("lessonAccess", () => {
  const published = { minTier: "pro" as const, published: true };
  const lesson = { isFreePreview: false, published: true };

  it("plan at or above the module's minimum can watch", () => {
    assert.equal(lessonAccess({ isAdmin: false, tier: "pro", module: published, lesson }), "watch");
    assert.equal(lessonAccess({ isAdmin: false, tier: "mentorship", module: published, lesson }), "watch");
  });

  it("lower plan or no plan is locked", () => {
    assert.equal(lessonAccess({ isAdmin: false, tier: "starter", module: published, lesson }), "locked");
    assert.equal(lessonAccess({ isAdmin: false, tier: null, module: published, lesson }), "locked");
  });

  it("free preview is open to any signed-in student", () => {
    assert.equal(lessonAccess({ isAdmin: false, tier: null, module: published, lesson: { ...lesson, isFreePreview: true } }), "watch");
  });

  it("drafts are hidden from students, even free previews", () => {
    assert.equal(lessonAccess({ isAdmin: false, tier: "mentorship", module: { ...published, published: false }, lesson }), "hidden");
    assert.equal(lessonAccess({ isAdmin: false, tier: null, module: published, lesson: { isFreePreview: true, published: false } }), "hidden");
  });

  it("admins can watch everything, drafts included", () => {
    assert.equal(lessonAccess({ isAdmin: true, tier: null, module: { ...published, published: false }, lesson }), "watch");
  });
});
