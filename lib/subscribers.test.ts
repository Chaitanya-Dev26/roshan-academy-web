import { test } from "node:test";
import assert from "node:assert/strict";
import { accessByUser, endsSoon, matches, perMonth, subState, type Sub } from "./subscribers";

const now = new Date("2026-12-26T06:00:00Z");
const days = (n: number) => new Date(now.getTime() + n * 864e5);
const sub = (p: Partial<Sub>): Sub => ({ userId: "u", tier: "pro", provider: "razorpay", status: "active", currentEnd: days(20), cancelAtPeriodEnd: false, ...p });

test("accessByUser keeps only people who can watch something now", () => {
  const map = accessByUser([sub({ userId: "a" }), sub({ userId: "a", tier: "starter", provider: "manual" }), sub({ userId: "b", status: "cancelled", currentEnd: days(-1) })], now);
  assert.equal(map.get("a")?.tier, "pro");
  assert.equal(map.has("b"), false);
});

test("ending soon: only access that really stops", () => {
  const of = (s: Sub) => accessByUser([s], now).get("u")!;
  assert.equal(endsSoon(of(sub({ currentEnd: days(3) })), now), false); // renews
  assert.equal(endsSoon(of(sub({ currentEnd: days(3), cancelAtPeriodEnd: true })), now), true);
  assert.equal(endsSoon(of(sub({ provider: "manual", currentEnd: days(3) })), now), true);
  assert.equal(endsSoon(of(sub({ provider: "manual", currentEnd: days(30) })), now), false);
  assert.equal(endsSoon(of(sub({ provider: "manual", currentEnd: null })), now), false);
});

test("student filters", () => {
  const paying = accessByUser([sub({})], now).get("u");
  const given = accessByUser([sub({ provider: "manual", currentEnd: null })], now).get("u");
  assert.equal(matches("paying", paying, now), true);
  assert.equal(matches("paying", given, now), false);
  assert.equal(matches("given", given, now), true);
  assert.equal(matches("none", undefined, now), true);
  assert.equal(matches("ending", undefined, now), false);
  assert.equal(matches("all", undefined, now), true);
});

test("subscription state in the admin's words", () => {
  assert.equal(subState(sub({}), now), "active");
  assert.equal(subState(sub({ cancelAtPeriodEnd: true }), now), "ending");
  assert.equal(subState(sub({ status: "cancelled", currentEnd: days(2) }), now), "ending");
  assert.equal(subState(sub({ status: "cancelled", currentEnd: days(-2) }), now), "ended");
  assert.equal(subState(sub({ status: "pending" }), now), "problem");
  assert.equal(subState(sub({ status: "halted", currentEnd: days(-9) }), now), "problem");
  assert.equal(subState(sub({ status: "created", currentEnd: null }), now), "unpaid");
  assert.equal(subState(sub({ status: "cancelled", currentEnd: null }), now), "unpaid"); // a checkout that was closed
  assert.equal(subState(sub({ status: "expired", currentEnd: null }), now), "unpaid");
});

test("yearly plans count as a twelfth per month", () => {
  assert.equal(perMonth({ amountPaise: 249900, interval: "monthly" }), 249900);
  assert.equal(perMonth({ amountPaise: 2499000, interval: "yearly" }), 208250);
  assert.equal(perMonth({ amountPaise: null, interval: null }), 0);
});
