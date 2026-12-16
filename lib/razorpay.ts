import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";
import { subscriptionStatuses, type SubscriptionStatus } from "@/lib/access-rules";

/**
 * Razorpay REST API (https://razorpay.com/docs/api/), called directly with Basic auth.
 * Server-only: the key secret must never reach the browser. (No `import "server-only"`, so the plan seed
 * script can use it; lib/env.ts already refuses to load in the browser.)
 */

const API = "https://api.razorpay.com/v1";

function config() {
  const keyId = env.RAZORPAY_KEY_ID;
  const keySecret = env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) throw new Error("Razorpay is not configured (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET)");
  return { keyId, keySecret };
}

export class RazorpayError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** Razorpay's own description, safe to show to the user */
    readonly description?: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { keyId, keySecret } = config();
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
      Accept: "application/json",
      "Content-Type": "application/json",
      ...init.headers,
    },
    cache: "no-store",
  });
  const body = (await res.json().catch(() => ({}))) as T & { error?: { description?: string } };
  if (!res.ok) {
    const description = body.error?.description;
    throw new RazorpayError(`Razorpay ${init.method ?? "GET"} ${path} failed: ${res.status} ${description ?? ""}`.trim(), res.status, description);
  }
  return body;
}

export type RazorpayPlan = { id: string; period: string; interval: number; item: { name: string; amount: number; currency: string } };

/** Subset of Razorpay's subscription entity that we use. Times are Unix seconds. */
export type RazorpaySubscription = {
  id: string;
  plan_id: string;
  status: string;
  current_start: number | null;
  current_end: number | null;
  ended_at: number | null;
  charge_at: number | null;
  paid_count: number;
  short_url?: string;
  notes?: Record<string, string> | unknown[];
};

/** Subset of Razorpay's payment entity (in subscription.charged webhooks). Amount in paise, time in Unix seconds. */
export type RazorpayPayment = {
  id: string;
  amount: number;
  currency: string;
  status: string;
  method?: string | null;
  created_at: number;
};

export function createPlan(input: { period: "monthly" | "yearly"; name: string; amountPaise: number; currency?: string; notes?: Record<string, string> }) {
  return request<RazorpayPlan>("/plans", {
    method: "POST",
    body: JSON.stringify({
      period: input.period,
      interval: 1,
      item: { name: input.name, amount: input.amountPaise, currency: input.currency ?? "INR" },
      notes: input.notes,
    }),
  });
}

/**
 * A subscription the student then authorises in Checkout. It renews every period until cancelled.
 * Razorpay requires a billing-cycle count: 10 years' worth (their documented maximum charge period).
 */
export function createSubscription(input: { planId: string; period: "monthly" | "yearly"; notes: Record<string, string> }) {
  return request<RazorpaySubscription>("/subscriptions", {
    method: "POST",
    body: JSON.stringify({
      plan_id: input.planId,
      total_count: input.period === "monthly" ? 120 : 10,
      quantity: 1,
      customer_notify: true,
      notes: input.notes,
    }),
  });
}

export function fetchSubscription(id: string) {
  return request<RazorpaySubscription>(`/subscriptions/${encodeURIComponent(id)}`);
}

export function fetchPayment(id: string) {
  return request<RazorpayPayment>(`/payments/${encodeURIComponent(id)}`);
}

/** atCycleEnd: keep access until the paid period ends (what students get); false cancels immediately */
export function cancelSubscription(id: string, atCycleEnd: boolean) {
  return request<RazorpaySubscription>(`/subscriptions/${encodeURIComponent(id)}/cancel`, {
    method: "POST",
    body: JSON.stringify({ cancel_at_cycle_end: atCycleEnd }),
  });
}

/** Razorpay's status → ours (same names). Unknown statuses → null, so they're ignored instead of guessed. */
export function mapSubscriptionStatus(status: string): SubscriptionStatus | null {
  return (subscriptionStatuses as readonly string[]).includes(status) ? (status as SubscriptionStatus) : null;
}

export const fromUnix = (s: number | null | undefined) => (s ? new Date(s * 1000) : null);

function safeEqualHex(expected: string, received: string | null | undefined) {
  if (!received) return false;
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(received.trim().toLowerCase(), "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Checkout success for a subscription: HMAC-SHA256(razorpay_payment_id + "|" + subscription_id, key secret), hex.
 * `subscriptionId` must be the id we stored on the server, not the one the browser sent back.
 */
export function verifyPaymentSignature(paymentId: string, subscriptionId: string, signature: string) {
  const { keySecret } = config();
  const expected = createHmac("sha256", keySecret).update(`${paymentId}|${subscriptionId}`).digest("hex");
  return safeEqualHex(expected, signature);
}

/** Webhooks: HMAC-SHA256 of the exact raw body with the webhook secret, hex, in X-Razorpay-Signature */
export function verifyWebhookSignature(rawBody: string, signature: string | null) {
  const secret = env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return false;
  const expected = createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
  return safeEqualHex(expected, signature);
}

/** Public: the browser needs it to open Checkout */
export function publicKeyId() {
  return config().keyId;
}
