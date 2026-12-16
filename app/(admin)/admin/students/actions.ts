"use server";

import { refresh } from "next/cache";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { subscription, tiers, user } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import type { FormState } from "../content/actions";

/**
 * Manual access: Roshan gives a student a plan without payment (free students, friends, refunds), or takes it away.
 * Stored as a "manual" subscription, so the same access rules apply as for paid ones.
 */

const grantSchema = z.object({
  tier: z.enum(tiers),
  // yyyy-mm-dd from <input type="date">; empty = no end date
  until: z
    .string()
    .trim()
    .transform((v) => v || undefined)
    .optional()
    .refine((v) => v === undefined || /^\d{4}-\d{2}-\d{2}$/.test(v), "Pick a valid end date"),
  note: z.string().trim().max(200, "Note is too long").default(""),
});

export async function grantAccess(userId: string, _: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const parsed = grantSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Please check the form" };
  const { tier, until, note } = parsed.data;

  // Access runs to the end of the chosen day, India time
  const end = until ? new Date(`${until}T23:59:59.999+05:30`) : null;
  if (end && (Number.isNaN(end.getTime()) || end.getTime() <= Date.now())) return { error: "The end date must be in the future" };

  const [student] = await db.select({ id: user.id }).from(user).where(eq(user.id, userId)).limit(1);
  if (!student) return { error: "Unknown student" };

  const now = new Date();
  await db.transaction(async (tx) => {
    // One manual grant at a time: a new grant replaces the old one
    await tx
      .update(subscription)
      .set({ status: "cancelled", currentEnd: now })
      .where(and(eq(subscription.userId, userId), eq(subscription.provider, "manual"), inArray(subscription.status, ["active", "pending"])));
    await tx.insert(subscription).values({
      userId,
      tier,
      provider: "manual",
      status: "active",
      currentStart: now,
      currentEnd: end,
      note: note || null,
      grantedBy: admin.id,
    });
  });
  refresh();
  return { saved: true };
}

/** Ends a manual grant now. Paid subscriptions are cancelled through Razorpay instead (Phase 4). */
export async function revokeGrant(subscriptionId: string) {
  await requireAdmin();
  if (!z.uuid().safeParse(subscriptionId).success) return;
  await db
    .update(subscription)
    .set({ status: "cancelled", currentEnd: new Date() })
    .where(and(eq(subscription.id, subscriptionId), eq(subscription.provider, "manual")));
  refresh();
}
