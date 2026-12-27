import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";
import { subscriptionStatuses, type SubscriptionStatus } from "@/lib/access-rules";

/**
 * Razorpay REST API (https://razorpay.com/docs/api/), called directly with Basic auth.
 * Server-only: the key secret must never reach the browser. (No `import "server-only"`, so the plan seed
 * script can use it; lib/env.ts already refuses to load in the browser.)
 */

const API = "https://api.razorpay.com/v1";
/** Better an error we can handle than a page that hangs. For creating and cancelling, the answer is worth waiting for. */
const READ_TIMEOUT_MS = 5000;
const WRITE_TIMEOUT_MS = 10_000;

function config() {
  const keyId = env.RAZORPAY_KEY_ID;
  const keySecret = env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) throw new Error("Razorpay is not configured (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET)");
  return { keyId, keySecret };
}

export class RazorpayError extends Error {
  constructor(
    message: string,
    /** HTTP status, or 0 when Razorpay didn't answer */
    readonly status: number,
    /** Razorpay's own description, safe to show to the user */
    readonly description?: string,
  ) {
    super(message);
  }
}

/** An id Razorpay doesn't have. That's also the answer for test ids when live keys are used, and the other way round. */
export const isUnknownId = (e: unknown) => e instanceof RazorpayError && e.status === 400 && /could not be found|does not exist/i.test(e.description ?? "");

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
    signal: AbortSignal.timeout(init.method ? WRITE_TIMEOUT_MS : READ_TIMEOUT_MS),
  }).catch((e: unknown) => {
    throw new RazorpayError(`Razorpay ${init.method ?? "GET"} ${path} got no answer: ${e instanceof Error ? e.message : e}`, 0);
  });
  const body = (await res.json().catch(() => null)) as (T & { error?: { description?: string } }) | null;
  // An answer that isn't JSON (an error page, or cut off halfway) tells us nothing, even with status 200
  if (!res.ok || !body) {
    const description = body?.error?.description;
    throw new RazorpayError(`Razorpay ${init.method ?? "GET"} ${path} failed: ${res.status} ${description ?? (body ? "" : "unreadable answer")}`.trim(), res.status, description);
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

/** Subset of Razorpay's payment entity (in subscription.charged webhooks). Amounts in paise, time in Unix seconds. */
export type RazorpayPayment = {
  id: string;
  amount: number;
  amount_refunded?: number | null;
  currency: string;
  status: string;
  method?: string | null;
  invoice_id?: string | null;
  created_at: number;
  /** Why it failed (https://razorpay.com/docs/errors/payments/list/) */
  error_code?: string | null;
  error_description?: string | null;
  error_reason?: string | null;
  error_step?: string | null;
  error_source?: string | null;
};

/** A way to pay that has problems at Razorpay (https://razorpay.com/docs/api/payments/downtime/entity/) */
export type RazorpayDowntime = { id: string; method: string; status: string; severity?: string | null; instrument?: Record<string, unknown> | null };

/** Subset of Razorpay's bill for one month or year of a subscription. It has a payment_id once it's paid. */
export type RazorpayInvoice = {
  id: string;
  subscription_id: string | null;
  payment_id: string | null;
  status: string;
  amount: number;
  amount_paid: number;
  currency: string;
  billing_start: number | null;
  billing_end: number | null;
  paid_at: number | null;
};
export type PaidInvoice = RazorpayInvoice & { payment_id: string };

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

export function fetchPlan(id: string) {
  return request<RazorpayPlan>(`/plans/${encodeURIComponent(id)}`);
}

/**
 * A subscription the student then authorises in Checkout. It renews every period until cancelled.
 * Razorpay requires a billing-cycle count: 10 years' worth (their documented maximum charge period).
 * It can only be paid until `payBefore`, so a checkout someone left open can't be paid weeks later.
 */
export function createSubscription(input: { planId: string; period: "monthly" | "yearly"; payBefore: Date; notes: Record<string, string> }) {
  return request<RazorpaySubscription>("/subscriptions", {
    method: "POST",
    body: JSON.stringify({
      plan_id: input.planId,
      total_count: input.period === "monthly" ? 120 : 10,
      quantity: 1,
      customer_notify: true,
      expire_by: Math.floor(input.payBefore.getTime() / 1000),
      notes: input.notes,
    }),
  });
}

export function fetchSubscription(id: string) {
  return request<RazorpaySubscription>(`/subscriptions/${encodeURIComponent(id)}`);
}

/** Only works for payments of the last 180 days */
export function fetchPayment(id: string) {
  return request<RazorpayPayment>(`/payments/${encodeURIComponent(id)}`);
}

/** Ways to pay that have problems right now */
export async function fetchDowntimes(method: "upi" | "card") {
  const { items = [] } = await request<{ items?: RazorpayDowntime[] }>(`/payments/downtimes?method=${method}`);
  return items.filter((d) => d.status === "started" || d.status === "updated");
}

export function fetchInvoice(id: string) {
  return request<RazorpayInvoice>(`/invoices/${encodeURIComponent(id)}`);
}

/** Every bill of this subscription that was paid, newest first. This is Razorpay's own proof of what a student paid for. */
export async function fetchPaidInvoices(subscriptionId: string) {
  const { items = [] } = await request<{ items?: RazorpayInvoice[] }>(`/invoices?subscription_id=${encodeURIComponent(subscriptionId)}&count=100`);
  return items
    .filter((i): i is PaidInvoice => i.subscription_id === subscriptionId && i.status === "paid" && Boolean(i.payment_id))
    .sort((a, b) => (b.billing_end ?? b.paid_at ?? 0) - (a.billing_end ?? a.paid_at ?? 0));
}

/**
 * Stops a subscription at once: Razorpay can't charge again, and stops retrying a failed payment. Can't be undone.
 * The student keeps the time they paid for, because our side remembers it (lib/billing-rules.ts).
 */
export function cancelSubscription(id: string) {
  return request<RazorpaySubscription>(`/subscriptions/${encodeURIComponent(id)}/cancel`, {
    method: "POST",
    body: JSON.stringify({ cancel_at_cycle_end: false }),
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
