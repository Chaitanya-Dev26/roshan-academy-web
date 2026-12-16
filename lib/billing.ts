import "server-only";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { payment, plan, subscription } from "@/db/schema";
import { fetchSubscription, fromUnix, mapSubscriptionStatus, type RazorpayPayment, type RazorpaySubscription } from "@/lib/razorpay";
import { tierRank } from "@/lib/access-rules";

/**
 * Keeps our `subscription` rows in step with Razorpay. Razorpay is the source of truth: every webhook,
 * checkout and billing-page refresh re-fetches the subscription and saves its current state, so duplicate
 * or out-of-order webhooks can't leave a wrong status behind.
 */

export type SyncResult = { id: string; userId: string; tier: string; planName: string | null; previousStatus: string; status: string; currentEnd: Date | null; cancelAtPeriodEnd: boolean } | null;

/** Save Razorpay's current state for one subscription. Returns null if we don't know this subscription. */
export async function syncSubscription(rz: RazorpaySubscription): Promise<SyncResult> {
  const [row] = await db
    .select({ id: subscription.id, userId: subscription.userId, tier: subscription.tier, status: subscription.status, cancelAtPeriodEnd: subscription.cancelAtPeriodEnd, planName: plan.name })
    .from(subscription)
    .leftJoin(plan, eq(plan.id, subscription.planId))
    .where(eq(subscription.razorpaySubscriptionId, rz.id))
    .limit(1);
  if (!row) return null;

  const status = mapSubscriptionStatus(rz.status) ?? row.status;
  const currentEnd = fromUnix(rz.current_end);
  await db
    .update(subscription)
    .set({ status, currentStart: fromUnix(rz.current_start), currentEnd })
    .where(eq(subscription.id, row.id));
  return { id: row.id, userId: row.userId, tier: row.tier, planName: row.planName, previousStatus: row.status, status, currentEnd, cancelAtPeriodEnd: row.cancelAtPeriodEnd };
}

export async function syncById(razorpaySubscriptionId: string) {
  return syncSubscription(await fetchSubscription(razorpaySubscriptionId));
}

/** Record a charge (first payment or renewal). Safe to call twice for the same payment. */
export async function recordPayment(sub: { id: string; userId: string }, p: RazorpayPayment) {
  const values = {
    userId: sub.userId,
    subscriptionId: sub.id,
    razorpayPaymentId: p.id,
    amountPaise: p.amount,
    currency: p.currency,
    status: p.status,
    method: p.method ?? null,
    paidAt: fromUnix(p.created_at) ?? new Date(),
  };
  await db.insert(payment).values(values).onConflictDoUpdate({ target: payment.razorpayPaymentId, set: { status: values.status, method: values.method } });
}

/** Plans on sale, lowest tier first, monthly before yearly */
export async function listPlans() {
  const rows = await db.select().from(plan).where(eq(plan.active, true)).orderBy(asc(plan.amountPaise));
  return rows.sort((a, b) => tierRank(a.tier) - tierRank(b.tier) || (a.interval === "monthly" ? -1 : 1));
}

/** Statuses where Razorpay may have moved on without us hearing yet (webhooks can't reach a laptop, or are late) */
const UNSETTLED = ["created", "authenticated", "active", "pending"] as const;

/**
 * The user's paid subscriptions, newest first. Unsettled ones are refreshed from Razorpay first (at most 3),
 * so the billing page is right even when a webhook hasn't arrived.
 */
export async function paidSubscriptions(userId: string, { refresh = false } = {}) {
  const load = () =>
    db
      .select({
        id: subscription.id,
        tier: subscription.tier,
        status: subscription.status,
        currentStart: subscription.currentStart,
        currentEnd: subscription.currentEnd,
        cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
        razorpaySubscriptionId: subscription.razorpaySubscriptionId,
        createdAt: subscription.createdAt,
        planName: plan.name,
        planInterval: plan.interval,
        amountPaise: plan.amountPaise,
      })
      .from(subscription)
      .leftJoin(plan, eq(plan.id, subscription.planId))
      .where(and(eq(subscription.userId, userId), eq(subscription.provider, "razorpay")))
      .orderBy(desc(subscription.createdAt));

  let rows = await load();
  if (refresh) {
    const stale = rows.filter((r) => r.razorpaySubscriptionId && (UNSETTLED as readonly string[]).includes(r.status)).slice(0, 3);
    if (stale.length) {
      await Promise.allSettled(stale.map((r) => syncById(r.razorpaySubscriptionId!)));
      rows = await load();
    }
  }
  return rows;
}

export async function paymentsFor(userId: string) {
  return db
    .select({ id: payment.id, amountPaise: payment.amountPaise, currency: payment.currency, status: payment.status, method: payment.method, paidAt: payment.paidAt, planName: plan.name })
    .from(payment)
    .leftJoin(subscription, eq(subscription.id, payment.subscriptionId))
    .leftJoin(plan, eq(plan.id, subscription.planId))
    .where(eq(payment.userId, userId))
    .orderBy(desc(payment.paidAt))
    .limit(50);
}

/** A paid subscription that's already running or being set up: stops buying a second one by accident */
export async function blockingSubscription(userId: string) {
  const [row] = await db
    .select({ id: subscription.id, status: subscription.status })
    .from(subscription)
    .where(and(eq(subscription.userId, userId), eq(subscription.provider, "razorpay"), inArray(subscription.status, ["authenticated", "active", "pending"])))
    .limit(1);
  return row ?? null;
}

export const inr = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
