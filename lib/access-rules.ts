// Who can watch what. Pure functions (no database, no server imports) so they can be unit-tested
// and shared with client code. lib/access.ts loads a user's subscriptions and runs them through these.
import { tiers, type Tier } from "./course-meta";

export const subscriptionProviders = ["manual", "razorpay"] as const;
export type SubscriptionProvider = (typeof subscriptionProviders)[number];

/** Razorpay's subscription statuses (manual grants use active / cancelled). */
export const subscriptionStatuses = [
  "created",
  "authenticated",
  "active",
  "pending",
  "halted",
  "paused",
  "cancelled",
  "completed",
  "expired",
] as const;
export type SubscriptionStatus = (typeof subscriptionStatuses)[number];

/**
 * Extra time a paid subscription keeps access after its period ends while the renewal is still being
 * confirmed (Razorpay's webhook can arrive late). Manual grants end exactly on their date.
 */
export const RENEWAL_GRACE_MS = 3 * 24 * 60 * 60 * 1000;

export type SubscriptionLike = {
  tier: Tier;
  provider: SubscriptionProvider;
  status: SubscriptionStatus;
  currentEnd: Date | null;
};

export function tierRank(tier: Tier) {
  return tiers.indexOf(tier);
}

/** Does this subscription give access at `now`? */
export function isLive(sub: SubscriptionLike, now: Date): boolean {
  const end = sub.currentEnd?.getTime();
  switch (sub.status) {
    // Paid up, or a renewal payment is being retried by Razorpay: keep access
    case "active":
    case "pending":
      // Only access that was given can be without an end date. A paid plan always has one.
      if (end === undefined) return sub.provider === "manual";
      return now.getTime() < end + (sub.provider === "razorpay" ? RENEWAL_GRACE_MS : 0);
    // Cancelled (or all cycles done): access until the end of what was paid for
    case "cancelled":
    case "completed":
      return end !== undefined && now.getTime() < end;
    // Not paid yet, payment retries exhausted, paused or expired: no access
    default:
      return false;
  }
}

export type Access = {
  /** Highest plan the user can watch right now, or null for none */
  tier: Tier | null;
  /** When that access ends. Null means no end date (or no access). */
  until: Date | null;
  provider: SubscriptionProvider | null;
  /** Paid access that won't renew */
  endsAtPeriodEnd: boolean;
};

export const noAccess: Access = { tier: null, until: null, provider: null, endsAtPeriodEnd: false };

/** Best access across all of a user's subscriptions: highest tier wins, then the latest end date. */
export function resolveAccess(subs: (SubscriptionLike & { cancelAtPeriodEnd?: boolean })[], now: Date): Access {
  let best: Access = noAccess;
  for (const s of subs) {
    if (!isLive(s, now)) continue;
    const better =
      best.tier === null ||
      tierRank(s.tier) > tierRank(best.tier) ||
      (tierRank(s.tier) === tierRank(best.tier) && laterEnd(s.currentEnd, best.until));
    if (better) {
      best = {
        tier: s.tier,
        until: s.currentEnd,
        provider: s.provider,
        endsAtPeriodEnd: s.status === "cancelled" || s.status === "completed" || Boolean(s.cancelAtPeriodEnd),
      };
    }
  }
  return best;
}

/** null counts as "never ends", so it's the latest */
function laterEnd(a: Date | null, b: Date | null) {
  if (a === null) return b !== null;
  if (b === null) return false;
  return a.getTime() > b.getTime();
}

export type LessonAccess = "watch" | "locked" | "hidden";

/**
 * Can this viewer open this lesson?
 * - hidden: not published (the lesson or its module), only admins see it
 * - watch: admin, a free-preview lesson, or a plan at or above the module's minimum
 * - locked: published, but the viewer's plan doesn't include it
 */
export function lessonAccess(input: {
  isAdmin: boolean;
  tier: Tier | null;
  module: { minTier: Tier; published: boolean };
  lesson: { isFreePreview: boolean; published: boolean };
}): LessonAccess {
  const { isAdmin, tier, module, lesson } = input;
  if (isAdmin) return "watch";
  if (!module.published || !lesson.published) return "hidden";
  if (lesson.isFreePreview) return "watch";
  if (tier !== null && tierRank(tier) >= tierRank(module.minTier)) return "watch";
  return "locked";
}
