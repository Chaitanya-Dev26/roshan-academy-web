"use server";

import { and, eq, gt } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { plan, subscription } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { razorpayEnabled } from "@/lib/env";
import { blockingSubscription, recordPayment, syncById, syncSubscription } from "@/lib/billing";
import { createSubscription, fetchPayment, fetchSubscription, publicKeyId, verifyPaymentSignature } from "@/lib/razorpay";

/**
 * Buying a plan:
 * 1. startCheckout: our server creates the Razorpay subscription (with the secret key) and gives the browser
 *    only its id + our public key id, to open Razorpay Checkout.
 * 2. The student approves the mandate (UPI Autopay / card) and pays the first period in Checkout.
 * 3. confirmCheckout: we verify Razorpay's signature, so a faked "paid" response can't unlock anything, then
 *    re-fetch the subscription from Razorpay and save it. Webhooks keep it up to date after that.
 */

export type CheckoutTicket =
  | { ok: true; keyId: string; subscriptionId: string; description: string; prefill: { name: string; email: string } }
  | { ok: false; error: string };

const REUSE_WINDOW_MS = 24 * 60 * 60 * 1000;

export async function startCheckout(planSlug: string): Promise<CheckoutTicket> {
  const user = await requireUser();
  if (!razorpayEnabled) return { ok: false, error: "Payments aren't set up yet." };

  const [p] = await db.select().from(plan).where(and(eq(plan.slug, planSlug), eq(plan.active, true))).limit(1);
  if (!p?.razorpayPlanId) return { ok: false, error: "This plan isn't available." };
  if (await blockingSubscription(user.id)) return { ok: false, error: "You already have a plan. You can manage it on the Billing page." };

  const ticket = (subscriptionId: string): CheckoutTicket => ({
    ok: true,
    keyId: publicKeyId(),
    subscriptionId,
    description: p.name,
    prefill: { name: user.name, email: user.email },
  });

  // Reuse an unpaid checkout for the same plan (e.g. the student closed the window), if Razorpay still has it open
  const [open] = await db
    .select({ rz: subscription.razorpaySubscriptionId })
    .from(subscription)
    .where(
      and(
        eq(subscription.userId, user.id),
        eq(subscription.planId, p.id),
        eq(subscription.status, "created"),
        gt(subscription.createdAt, new Date(Date.now() - REUSE_WINDOW_MS)),
      ),
    )
    .limit(1);
  if (open?.rz) {
    const rz = await fetchSubscription(open.rz).catch(() => null);
    if (rz?.status === "created") return ticket(rz.id);
    if (rz) await syncSubscription(rz);
  }

  const rz = await createSubscription({ planId: p.razorpayPlanId, period: p.interval, notes: { userId: user.id, plan: p.slug } });
  await db.insert(subscription).values({
    userId: user.id,
    tier: p.tier,
    provider: "razorpay",
    status: "created",
    planId: p.id,
    razorpaySubscriptionId: rz.id,
  });
  return ticket(rz.id);
}

const confirmSchema = z.object({
  razorpay_payment_id: z.string().min(1).max(100),
  razorpay_subscription_id: z.string().min(1).max(100),
  razorpay_signature: z.string().min(1).max(200),
});

export async function confirmCheckout(input: unknown): Promise<{ ok: true; status: string } | { ok: false; error: string }> {
  const user = await requireUser();
  const parsed = confirmSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Payment response was incomplete." };
  const { razorpay_payment_id, razorpay_subscription_id, razorpay_signature } = parsed.data;

  // Only a subscription this user started; its id comes from our database for the signature check
  const [row] = await db
    .select({ id: subscription.id, userId: subscription.userId, rz: subscription.razorpaySubscriptionId })
    .from(subscription)
    .where(and(eq(subscription.userId, user.id), eq(subscription.razorpaySubscriptionId, razorpay_subscription_id)))
    .limit(1);
  if (!row?.rz) return { ok: false, error: "We couldn't find this checkout." };
  if (!verifyPaymentSignature(razorpay_payment_id, row.rz, razorpay_signature)) {
    return { ok: false, error: "We couldn't verify this payment. If money was taken, it will show up on the Billing page shortly." };
  }

  const payment = await fetchPayment(razorpay_payment_id).catch(() => null);
  if (payment) await recordPayment(row, payment);

  // Right after paying, Razorpay can take a few seconds to move the subscription to "active"
  let synced = await syncById(row.rz);
  for (let i = 0; i < 3 && synced && synced.status !== "active"; i++) {
    await new Promise((r) => setTimeout(r, 1500));
    synced = await syncById(row.rz);
  }
  return { ok: true, status: synced?.status ?? "unknown" };
}
