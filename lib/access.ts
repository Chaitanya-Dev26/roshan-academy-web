import "server-only";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { subscription } from "@/db/schema";
import { resolveAccess, type Access } from "@/lib/access-rules";

/**
 * The one place that answers "what can this user watch right now?". Every student page, the progress API
 * and (in Phase 4) billing go through this. The rules themselves are in lib/access-rules.ts (unit-tested).
 * `cache` dedupes it within one request.
 */
export const getAccess = cache(async (userId: string): Promise<Access> => {
  const subs = await db
    .select({
      tier: subscription.tier,
      provider: subscription.provider,
      status: subscription.status,
      currentEnd: subscription.currentEnd,
      cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
    })
    .from(subscription)
    .where(eq(subscription.userId, userId));
  return resolveAccess(subs, new Date());
});
