import "server-only";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { rateLimit } from "@/db/schema";

/**
 * Fixed-window limit for our own server actions, stored in Better Auth's rate_limit table (serverless functions
 * share no memory). Better Auth's built-in limits only cover its HTTP endpoints, not auth.api calls from actions.
 * Returns true when the call is allowed. One atomic upsert, so parallel requests can't slip past the limit.
 */
export async function allow(key: string, { max, windowSec }: { max: number; windowSec: number }) {
  const now = Date.now();
  const windowStart = now - windowSec * 1000;
  const [row] = await db
    .insert(rateLimit)
    .values({ id: randomUUID(), key: `app:${key}`, count: 1, lastRequest: now })
    .onConflictDoUpdate({
      target: rateLimit.key,
      set: {
        // lastRequest holds the start of the current window
        count: sql`case when ${rateLimit.lastRequest} < ${windowStart} then 1 else ${rateLimit.count} + 1 end`,
        lastRequest: sql`case when ${rateLimit.lastRequest} < ${windowStart} then ${now} else ${rateLimit.lastRequest} end`,
      },
    })
    .returning({ count: rateLimit.count });
  return (row?.count ?? 1) <= max;
}
