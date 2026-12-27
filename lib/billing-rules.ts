// What a payment, a cancellation or a refund means for a student, worked out from what Razorpay says.
// Pure functions (no database, no network) so they can be unit-tested. lib/billing.ts collects the facts and saves the result.
import type { SubscriptionStatus } from "./access-rules";

const DAY = 24 * 60 * 60 * 1000;
const INDIA = 5.5 * 60 * 60 * 1000;

/** The last moment of that day in India, so "you can watch until 27 Jan" includes the 27th */
export const endOfIndianDay = (d: Date) => new Date((Math.floor((d.getTime() + INDIA) / DAY) + 1) * DAY - INDIA - 1);

/** The student got the money back: we refunded it, or their bank took it back after a dispute ("chargeback") */
export const moneyIsBack = (paymentStatus: string) => paymentStatus === "refunded" || paymentStatus === "chargeback";

/** Razorpay's payment status, except that a payment that was refunded in full is always "refunded" */
export function paymentStatus(p: { status: string; amount: number; amount_refunded?: number | null }) {
  return p.amount > 0 && (p.amount_refunded ?? 0) >= p.amount ? "refunded" : p.status;
}

type Period = { currentStart: Date | null; currentEnd: Date | null };

/** What our subscription row should say. This decides how long a student can watch. */
export function planState(p: {
  /** Razorpay's status and current billing cycle */
  status: SubscriptionStatus;
  cycle: Period;
  /** End of the last paid bill. Null: nothing was ever paid. Undefined: Razorpay didn't show us the bills. */
  paidUntil: Date | null | undefined;
  /** The money for the last paid bill went back to the student */
  moneyBack: boolean;
  /** What the row says now */
  saved: Period;
  now: Date;
}): Period & { status: SubscriptionStatus } {
  const { status, cycle, paidUntil, saved, now } = p;
  const currentStart = cycle.currentStart ?? saved.currentStart;

  // The money is back, so access ends now (or stays ended, when this is checked again later)
  if (p.moneyBack) return { status: "cancelled", currentStart, currentEnd: saved.currentEnd && saved.currentEnd < now ? saved.currentEnd : now };

  switch (status) {
    case "created":
    case "authenticated":
      return { status, ...cycle };
    case "active":
      return { status, currentStart, currentEnd: cycle.currentEnd ?? paidUntil ?? saved.currentEnd };
    // A renewal failed, or the plan has stopped: only what was really paid for counts
    default: {
      const end = paidUntil === undefined ? (saved.currentEnd ?? cycle.currentEnd) : paidUntil;
      const stopped = status === "cancelled" || status === "completed";
      return { status, currentStart, currentEnd: end && stopped ? endOfIndianDay(end) : end };
    }
  }
}

/**
 * Who can pay. Razorpay's test card numbers are public, so with test keys on the live site anyone could open the whole
 * course for free. There, only admins and chosen emails can. On your own computer the test keys work for everyone.
 */
export function canPay(setup: { enabled: boolean; testMode: boolean; liveSite: boolean; testEmails?: string }, user: { email: string; role: string }) {
  if (!setup.enabled) return false;
  if (!setup.testMode || !setup.liveSite) return true;
  const chosen = (setup.testEmails ?? "").split(",").map((e) => e.trim().toLowerCase());
  return user.role === "admin" || (user.email !== "" && chosen.includes(user.email.toLowerCase()));
}
