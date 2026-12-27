// Run with: npm test
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { canPay, endOfIndianDay, paymentStatus, planState } from "./billing-rules";
import { isLive } from "./access-rules";

const d = (s: string) => new Date(s);
const now = d("2027-01-10T10:00:00+05:30");
const paidUntil = d("2027-01-27T00:00:00+05:30"); // Razorpay's end of a month that started on 27 Dec
const start = d("2026-12-27T17:03:58+05:30");
const nothing = { currentStart: null, currentEnd: null };
const month = { currentStart: start, currentEnd: paidUntil };
const state = (p: Partial<Parameters<typeof planState>[0]>) => planState({ status: "active", cycle: month, paidUntil, moneyBack: false, saved: month, now, ...p });
const canWatch = (s: ReturnType<typeof planState>, at: Date) => isLive({ tier: "starter", provider: "razorpay", ...s }, at);

describe("planState: how long a student can watch", () => {
  it("cancelled: until the end of the last paid day, and that day counts", () => {
    const s = state({ status: "cancelled" });
    assert.equal(s.currentEnd?.toISOString(), d("2027-01-27T23:59:59.999+05:30").toISOString());
    assert.equal(canWatch(s, d("2027-01-27T21:00:00+05:30")), true);
    assert.equal(canWatch(s, d("2027-01-28T00:00:01+05:30")), false);
    // Checked again later: still the same day
    assert.deepEqual(state({ status: "cancelled", saved: s }), s);
    assert.equal(state({ status: "cancelled", saved: s, paidUntil: undefined }).currentEnd?.getTime(), s.currentEnd?.getTime());
  });

  it("a failed renewal doesn't give away the unpaid month, only 3 days for Razorpay's retries", () => {
    const next = { currentStart: paidUntil, currentEnd: d("2027-02-27T00:00:00+05:30") };
    const s = state({ status: "pending", cycle: next });
    assert.equal(s.currentEnd?.getTime(), paidUntil.getTime());
    assert.equal(canWatch(s, d("2027-01-29T12:00:00+05:30")), true);
    assert.equal(canWatch(s, d("2027-01-30T00:00:01+05:30")), false);
    assert.equal(canWatch(state({ status: "halted", cycle: next }), d("2027-01-27T12:00:00+05:30")), false);
  });

  it("a checkout nobody paid never opens anything", () => {
    for (const status of ["created", "authenticated", "pending", "cancelled", "expired", "halted"] as const) {
      const s = state({ status, cycle: nothing, paidUntil: null, saved: nothing });
      assert.equal(s.currentEnd, null, status);
      assert.equal(canWatch(s, now), false, status);
    }
    // Not even when Razorpay names a cycle for it
    assert.equal(canWatch(state({ status: "cancelled", paidUntil: null, saved: nothing }), now), false);
  });

  it("money back: ends now, and stays ended at the same moment", () => {
    const s = state({ moneyBack: true });
    assert.equal(s.status, "cancelled");
    assert.equal(s.currentEnd?.getTime(), now.getTime());
    assert.equal(canWatch(s, now), false);
    assert.equal(state({ moneyBack: true, saved: s, now: d("2027-01-12T10:00:00+05:30") }).currentEnd?.getTime(), now.getTime());
  });

  it("running: Razorpay's own dates", () => {
    assert.deepEqual(state({}), { status: "active", ...month });
    assert.equal(state({ cycle: nothing }).currentEnd?.getTime(), paidUntil.getTime());
  });
});

it("endOfIndianDay", () => {
  assert.equal(endOfIndianDay(d("2027-01-27T00:00:00+05:30")).toISOString(), "2027-01-27T18:29:59.999Z");
  assert.equal(endOfIndianDay(d("2027-01-27T23:59:59.999+05:30")).toISOString(), "2027-01-27T18:29:59.999Z");
});

it("a payment counts as refunded only when all of it went back", () => {
  assert.equal(paymentStatus({ status: "captured", amount: 99900 }), "captured");
  assert.equal(paymentStatus({ status: "captured", amount: 99900, amount_refunded: 500 }), "captured");
  assert.equal(paymentStatus({ status: "captured", amount: 99900, amount_refunded: 99900 }), "refunded");
  assert.equal(paymentStatus({ status: "refunded", amount: 99900 }), "refunded");
});

describe("canPay: test cards are public, so test keys on the live site are for chosen accounts only", () => {
  const student = { email: "student@example.test", role: "user" };
  const live = { enabled: true, testMode: true, liveSite: true };
  it("test keys on the live site", () => {
    assert.equal(canPay(live, student), false);
    assert.equal(canPay({ ...live, testEmails: "" }, { email: "", role: "user" }), false);
    assert.equal(canPay({ ...live, testEmails: "someone@example.test, Student@Example.test" }, student), true);
    assert.equal(canPay(live, { ...student, role: "admin" }), true);
  });
  it("test keys on your own computer, and real keys, work for everyone", () => {
    assert.equal(canPay({ ...live, liveSite: false }, student), true);
    assert.equal(canPay({ ...live, testMode: false }, student), true);
  });
  it("nobody can pay while something is missing", () => {
    assert.equal(canPay({ ...live, enabled: false }, { ...student, role: "admin" }), false);
  });
});
