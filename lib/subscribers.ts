import { isLive, resolveAccess, type Access, type SubscriptionLike } from "./access-rules";

/** How the admin pages sort students and subscriptions into groups. Pure, so it can be unit-tested. */

const DAY = 864e5;
export const SOON_DAYS = 7;

export type Sub = SubscriptionLike & { userId: string; cancelAtPeriodEnd: boolean };

export const studentFilters = ["all", "paying", "given", "none", "ending"] as const;
export type StudentFilter = (typeof studentFilters)[number];

/** Access that stops within a week unless someone acts: a cancelled plan, or access given until a date */
export function endsSoon(access: Access, now: Date) {
  if (!access.tier || !access.until) return false;
  const stops = access.provider === "manual" || access.endsAtPeriodEnd;
  return stops && access.until.getTime() - now.getTime() < SOON_DAYS * DAY;
}

/** Everyone's access right now, for users who have any */
export function accessByUser(subs: Sub[], now: Date): Map<string, Access> {
  const grouped = new Map<string, Sub[]>();
  for (const s of subs) grouped.set(s.userId, [...(grouped.get(s.userId) ?? []), s]);
  const out = new Map<string, Access>();
  for (const [userId, own] of grouped) {
    const access = resolveAccess(own, now);
    if (access.tier) out.set(userId, access);
  }
  return out;
}

export function matches(filter: StudentFilter, access: Access | undefined, now: Date) {
  switch (filter) {
    case "all":
      return true;
    case "paying":
      return access?.provider === "razorpay";
    case "given":
      return access?.provider === "manual";
    case "none":
      return !access;
    case "ending":
      return access !== undefined && endsSoon(access, now);
  }
}

/**
 * Where a paid subscription stands, in the words the admin sees.
 * - active: paid and renewing
 * - ending: cancelled, still running until the end of what was paid for
 * - problem: a renewal payment failed (Razorpay is retrying, or has given up)
 * - ended: over
 * - unpaid: checkout started but never paid
 */
export type SubState = "active" | "ending" | "problem" | "ended" | "unpaid";

export function subState(s: Sub, now: Date): SubState {
  if (s.status === "created" || s.status === "authenticated") return "unpaid";
  // Closed before the first payment: an abandoned checkout, not a subscriber who left
  if (s.provider === "razorpay" && !s.currentEnd && (s.status === "cancelled" || s.status === "expired")) return "unpaid";
  if (s.status === "pending" || s.status === "halted" || s.status === "paused") return "problem";
  if (!isLive(s, now)) return "ended";
  return s.cancelAtPeriodEnd || s.status === "cancelled" || s.status === "completed" ? "ending" : "active";
}

/** What a plan brings in per month; a yearly plan counts as a twelfth */
export const perMonth = (p: { amountPaise: number | null; interval: "monthly" | "yearly" | null }) => (p.amountPaise ?? 0) / (p.interval === "yearly" ? 12 : 1);
