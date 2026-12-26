"use server";

import { refresh } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { plan, subscription } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { env, razorpayEnabled } from "@/lib/env";
import { syncSubscription } from "@/lib/billing";
import { cancelSubscription, RazorpayError } from "@/lib/razorpay";
import { cancellationEmail, sendEmail } from "@/lib/email";
import { dateFmt } from "@/lib/course-meta";

export type CancelState = { error?: string; done?: boolean } | undefined;

/**
 * Student cancels their paid plan. An active plan is cancelled at the end of the billing cycle, so they keep
 * what they paid for; one that was never charged (still being set up) is cancelled straight away.
 */
export async function cancelPlan(subscriptionId: string): Promise<CancelState> {
  const user = await requireUser();
  if (!z.uuid().safeParse(subscriptionId).success) return { error: "Unknown plan" };

  const [row] = await db
    .select({ status: subscription.status, rz: subscription.razorpaySubscriptionId, cancelAtPeriodEnd: subscription.cancelAtPeriodEnd, planName: plan.name })
    .from(subscription)
    .leftJoin(plan, eq(plan.id, subscription.planId))
    .where(and(eq(subscription.id, subscriptionId), eq(subscription.userId, user.id), eq(subscription.provider, "razorpay")))
    .limit(1);
  if (!row?.rz) return { error: "Unknown plan" };
  if (row.cancelAtPeriodEnd || row.status === "cancelled") return { done: true };
  if (!["active", "pending", "authenticated"].includes(row.status)) return { error: "This plan can't be cancelled." };

  if (!razorpayEnabled) return { error: "Payments aren't connected, so this plan can't be cancelled here right now." };

  const atCycleEnd = row.status === "active" || row.status === "pending";
  try {
    const rz = await cancelSubscription(row.rz, atCycleEnd);
    await db.update(subscription).set({ cancelAtPeriodEnd: atCycleEnd }).where(eq(subscription.id, subscriptionId));
    const synced = await syncSubscription(rz);
    const end = atCycleEnd && synced?.currentEnd ? dateFmt.format(synced.currentEnd) : null;
    sendEmail(cancellationEmail(user.email, row.planName ?? "your", end, `${env.BETTER_AUTH_URL}/billing`));
  } catch (e) {
    if (e instanceof RazorpayError) return { error: e.description ?? "Razorpay couldn't cancel this plan. Please try again." };
    throw e;
  }
  refresh();
  return { done: true };
}
