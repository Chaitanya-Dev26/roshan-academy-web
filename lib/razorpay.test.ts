// Run with: npm test
import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";

// lib/env validates process.env on import, so set test values first and import the module afterwards
const KEY_SECRET = "test_key_secret_123";
const WEBHOOK_SECRET = "test_webhook_secret_456";
Object.assign(process.env, {
  BETTER_AUTH_URL: "http://localhost:3000",
  BETTER_AUTH_SECRET: "x".repeat(32),
  DATABASE_URL: "postgres://localhost/test",
  RAZORPAY_KEY_ID: "rzp_test_abc",
  RAZORPAY_KEY_SECRET: KEY_SECRET,
  RAZORPAY_WEBHOOK_SECRET: WEBHOOK_SECRET,
});

let rz: typeof import("./razorpay");
before(async () => {
  rz = await import("./razorpay");
});

const hmac = (key: string, msg: string) => createHmac("sha256", key).update(msg).digest("hex");

describe("verifyPaymentSignature (checkout)", () => {
  const sig = hmac(KEY_SECRET, "pay_123|sub_456");

  it("accepts Razorpay's signature of payment_id|subscription_id", () => {
    assert.equal(rz.verifyPaymentSignature("pay_123", "sub_456", sig), true);
    assert.equal(rz.verifyPaymentSignature("pay_123", "sub_456", sig.toUpperCase()), true);
  });

  it("rejects a signature for a different subscription or payment", () => {
    assert.equal(rz.verifyPaymentSignature("pay_123", "sub_OTHER", sig), false);
    assert.equal(rz.verifyPaymentSignature("pay_OTHER", "sub_456", sig), false);
  });

  it("rejects the wrong order, wrong key, and junk", () => {
    assert.equal(rz.verifyPaymentSignature("pay_123", "sub_456", hmac(KEY_SECRET, "sub_456|pay_123")), false);
    assert.equal(rz.verifyPaymentSignature("pay_123", "sub_456", hmac("wrong", "pay_123|sub_456")), false);
    assert.equal(rz.verifyPaymentSignature("pay_123", "sub_456", "abc"), false);
    assert.equal(rz.verifyPaymentSignature("pay_123", "sub_456", ""), false);
  });
});

describe("verifyWebhookSignature", () => {
  const body = JSON.stringify({ event: "subscription.charged", payload: {} });

  it("accepts the HMAC of the exact raw body", () => {
    assert.equal(rz.verifyWebhookSignature(body, hmac(WEBHOOK_SECRET, body)), true);
  });

  it("rejects a changed body, a missing header, or the wrong secret", () => {
    assert.equal(rz.verifyWebhookSignature(body + " ", hmac(WEBHOOK_SECRET, body)), false);
    assert.equal(rz.verifyWebhookSignature(body, null), false);
    assert.equal(rz.verifyWebhookSignature(body, hmac(KEY_SECRET, body)), false);
  });
});

describe("mapSubscriptionStatus", () => {
  it("keeps Razorpay's statuses and ignores unknown ones", () => {
    for (const s of ["created", "authenticated", "active", "pending", "halted", "paused", "cancelled", "completed", "expired"]) {
      assert.equal(rz.mapSubscriptionStatus(s), s);
    }
    assert.equal(rz.mapSubscriptionStatus("something_new"), null);
  });

  it("converts Unix seconds to dates", () => {
    assert.equal(rz.fromUnix(1_700_000_000)?.toISOString(), "2023-11-14T22:13:20.000Z");
    assert.equal(rz.fromUnix(null), null);
  });
});
