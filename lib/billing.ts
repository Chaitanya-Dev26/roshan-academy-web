import "server-only";
import { and, asc, desc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { payment, plan, problem, subscription } from "@/db/schema";
import { isLive, tierRank, type SubscriptionStatus } from "@/lib/access-rules";
import { canPay, moneyIsBack, paymentStatus, planState } from "@/lib/billing-rules";
import { env, isLiveSite, razorpayEnabled, razorpayTestMode } from "@/lib/env";
import {
  cancelSubscription,
  fetchInvoice,
  fetchPaidInvoices,
  fetchPayment,
  fetchSubscription,
  fromUnix,
  isUnknownId,
  mapSubscriptionStatus,
  RazorpayError,
  type PaidInvoice,
  type RazorpayPayment,
  type RazorpaySubscription,
} from "@/lib/razorpay";
import type { Details } from "@/lib/problem-texts";
import { solved, tell, tellError, tellRazorpay } from "@/lib/problems";

/**
 * Keeps our `subscription` and `payment` rows in step with Razorpay. Razorpay is the source of truth: every webhook,
 * checkout, cancellation and Billing visit asks for the subscription and its paid bills again and saves what it says.
 * So it doesn't matter if a webhook is late, comes twice or never, or if the browser closed right after paying.
 */

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Waits until nobody else is working on `key`, and keeps it until the transaction ends */
export const lock = (tx: Tx, key: string) => tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`);

/** Is this account allowed to buy? False until Razorpay is connected; with test keys the live site only allows chosen accounts. */
export const paymentsOpenFor = (user: { email: string; role: string }) => canPay({ enabled: razorpayEnabled, testMode: razorpayTestMode, liveSite: isLiveSite, testEmails: env.RAZORPAY_TEST_EMAILS }, user);

export type SyncResult = {
  id: string;
  userId: string;
  tier: string;
  planName: string | null;
  previousStatus: SubscriptionStatus;
  status: SubscriptionStatus;
  currentEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  /** The plan at Razorpay. Missing when we didn't have to ask. */
  razorpayPlanId?: string;
  /** False when Razorpay didn't show us every paid bill, so the payment history may miss one */
  complete: boolean;
  /** True when it was still open or running, and `stop` ended it */
  stopped?: boolean;
};

type SyncOptions = {
  /** Work inside this transaction */
  tx?: Tx;
  /** Skip asking Razorpay when we did so this recently */
  maxAgeMs?: number;
  /** End it at Razorpay first, so nothing can be charged any more. The student keeps the time they paid for. */
  stop?: boolean;
  /** A payment from a signed webhook: save it even if its bill can't be read */
  payment?: RazorpayPayment;
  /** Id of a payment the student's bank took back (a dispute we lost) */
  chargeback?: string;
};

const selectRow = {
  id: subscription.id,
  userId: subscription.userId,
  tier: subscription.tier,
  status: subscription.status,
  currentStart: subscription.currentStart,
  currentEnd: subscription.currentEnd,
  cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
  updatedAt: subscription.updatedAt,
  planName: plan.name,
  paise: plan.amountPaise,
};

const asResult = ({ id, userId, tier, planName, status, currentEnd, cancelAtPeriodEnd }: Omit<SyncResult, "previousStatus" | "complete">, previousStatus: SubscriptionStatus, complete = true): SyncResult => ({
  id,
  userId,
  tier,
  planName,
  previousStatus,
  status,
  currentEnd,
  cancelAtPeriodEnd,
  complete,
});

/** Razorpay's statuses in which it may still take money by itself */
const CAN_CHARGE = ["authenticated", "active", "pending", "halted", "paused"];
/** The same, plus a checkout the student could still pay */
const CAN_STOP = ["created", ...CAN_CHARGE];

/**
 * Brings one subscription in line with Razorpay: status, how long it's paid for, and every payment. Returns null if we
 * don't know it. One at a time per subscription, so an older answer can't overwrite a newer one.
 */
export async function syncById(razorpaySubscriptionId: string, options: SyncOptions = {}): Promise<SyncResult | null> {
  const work = async (tx: Tx) => {
    await lock(tx, `subscription:${razorpaySubscriptionId}`);
    const [row] = await tx.select(selectRow).from(subscription).leftJoin(plan, eq(plan.id, subscription.planId)).where(eq(subscription.razorpaySubscriptionId, razorpaySubscriptionId)).limit(1);
    if (!row) return null;
    if (Date.now() - row.updatedAt.getTime() < (options.maxAgeMs ?? 0)) return asResult(row, row.status);

    let rz: RazorpaySubscription;
    try {
      rz = await fetchSubscription(razorpaySubscriptionId);
    } catch (e) {
      if (!isUnknownId(e)) throw e;
      // Made with the other set of keys (test or live). An unpaid checkout is worthless now; anything else runs out by itself.
      if (row.status !== "created") return asResult(row, row.status);
      await tx.update(subscription).set({ status: "expired" }).where(eq(subscription.id, row.id));
      return asResult({ ...row, status: "expired" }, row.status);
    }

    // Before reading the bills, so a payment that came in at the last moment is on them
    const stopped = Boolean(options.stop) && CAN_STOP.includes(rz.status);
    if (stopped) rz = await cancelSubscription(rz.id);

    const about = { userId: row.userId, subject: rz.id, details: { plan: row.planName ?? undefined, paise: row.paise ?? undefined } satisfies Details };
    /** For answers that would be good to have, but that nothing depends on */
    const unreadable = (e: unknown) => {
      if (!(e instanceof RazorpayError)) throw e;
      tellRazorpay("bill-unreadable", e, { ...about, once: true });
    };

    // The status still counts if Razorpay won't show us the bills
    const bills = rz.status === "created" ? [] : await fetchPaidInvoices(rz.id).catch((e) => (unreadable(e), undefined));
    if (options.payment) await recordPayment(tx, row, options.payment);
    const history = await savePayments(tx, row, bills ?? [], unreadable, options.chargeback);

    const next = planState({
      status: mapSubscriptionStatus(rz.status) ?? row.status,
      cycle: { currentStart: fromUnix(rz.current_start), currentEnd: fromUnix(rz.current_end) },
      paidUntil: bills && fromUnix(bills[0]?.billing_end),
      moneyBack: history.moneyBack,
      saved: row,
      now: new Date(),
    });
    await tx.update(subscription).set(next).where(eq(subscription.id, row.id));

    // Whoever got their money back must not be charged again next month. Tried again on every check until it works.
    if (history.moneyBack && CAN_CHARGE.includes(rz.status))
      await cancelSubscription(rz.id).then(
        (after) => (rz = after),
        (e) => {
          if (!(e instanceof RazorpayError)) throw e;
          tellRazorpay("refund-still-running", e, { ...about, once: true });
        },
      );

    const result = { ...asResult({ ...row, ...next }, row.status, bills !== undefined && history.complete), razorpayPlanId: rz.plan_id, stopped };
    await followUp(tx, result, rz, about);
    return result;
  };
  return options.tx ? work(options.tx) : db.transaction(work);
}

/** What this answer from Razorpay means for the open problems, and the new ones it shows (Admin → Problems) */
async function followUp(tx: Tx, now: SyncResult, rz: RazorpaySubscription, about: { userId: string; subject: string; details: Details }) {
  const { userId, subject } = about;
  const over: Parameters<typeof solved> = [{ kinds: ["buy-no-answer", "billing-no-answer", "razorpay-keys"] }]; // Razorpay answers
  if (now.complete) over.push({ kinds: ["bill-unreadable"], subject });
  if (now.status === "active") {
    over.push({ kinds: ["paid-no-answer", "paid-unconfirmed", "renewal-failed", "renewal-stopped"], subject }, { kinds: ["payment-failed", "window-blocked", "buy-refused"], userId });
    if (now.previousStatus !== "active") {
      over.push({ kinds: ["many-failed"] });
      const others = await tx.$count(subscription, and(eq(subscription.userId, userId), eq(subscription.provider, "razorpay"), ne(subscription.id, now.id), inArray(subscription.status, ["authenticated", "active", "pending"])));
      if (others) tell("two-plans", { userId, once: true, details: { count: others + 1 }, technical: `${subject} is active, and ${others} more` });
    }
  }
  // It can't be charged any more, so there's nothing left to stop
  if (rz.status !== "created" && !CAN_CHARGE.includes(rz.status))
    over.push({ kinds: ["paid-no-answer", "paid-unconfirmed", "renewal-failed", "renewal-stopped", "cancel-no-answer", "cancel-unknown", "refund-still-running"], subject }, { kinds: ["two-plans"], userId });
  if (now.status !== now.previousStatus && now.status === "pending") tell("renewal-failed", { ...about, once: true, technical: `${subject} is pending` });
  if (now.status !== now.previousStatus && now.status === "halted") {
    over.push({ kinds: ["renewal-failed"], subject });
    tell("renewal-stopped", { ...about, once: true, technical: `${subject} is halted` });
  }
  solved(...over);
}

/** Razorpay only shows single payments of the last 180 days */
const canLookUp = (bill: PaidInvoice) => (bill.paid_at ?? 0) * 1000 > Date.now() - 175 * 24 * 60 * 60 * 1000;

/** Adds the paid bills we don't have yet to the payment history, and checks whether the money for the newest one went back */
async function savePayments(tx: Tx, sub: { id: string; userId: string }, bills: PaidInvoice[], unreadable: (e: unknown) => void, chargeback?: string) {
  const newest = bills[0];
  if (!newest) return { moneyBack: false, complete: !chargeback };

  const saved = await tx.select({ id: payment.razorpayPaymentId }).from(payment).where(inArray(payment.razorpayPaymentId, bills.map((b) => b.payment_id)));
  const isSaved = (b: PaidInvoice) => saved.some((s) => s.id === b.payment_id);
  // The newest is looked up every time, because it can still be refunded. A long gap is filled in steps of 12.
  const wanted = bills.filter((b) => !isSaved(b) || (b === newest && canLookUp(b))).slice(0, 12);
  let complete = true;
  const found = await Promise.all(
    wanted.map(async (b): Promise<RazorpayPayment> => {
      const fromBill = { id: b.payment_id, amount: b.amount_paid, currency: b.currency, status: "captured", created_at: b.paid_at ?? b.billing_start ?? Math.floor(Date.now() / 1000) };
      if (!canLookUp(b)) return fromBill;
      return fetchPayment(b.payment_id).catch((e) => {
        unreadable(e);
        complete = false;
        return fromBill; // the bill says it was paid, so the student sees it either way
      });
    }),
  );
  for (const p of found) await recordPayment(tx, sub, p);

  if (chargeback) await tx.update(payment).set({ status: "chargeback" }).where(and(eq(payment.razorpayPaymentId, chargeback), eq(payment.subscriptionId, sub.id), ne(payment.status, "refunded")));
  const [last] = await tx.select({ status: payment.status }).from(payment).where(eq(payment.razorpayPaymentId, newest.payment_id)).limit(1);
  return { moneyBack: moneyIsBack(last?.status ?? ""), complete };
}

/** Saves a charge (first payment or renewal). Safe to call twice, and money that went back stays marked as such. */
async function recordPayment(tx: Tx, sub: { id: string; userId: string }, p: RazorpayPayment) {
  await tx
    .insert(payment)
    .values({
      userId: sub.userId,
      subscriptionId: sub.id,
      razorpayPaymentId: p.id,
      amountPaise: p.amount,
      currency: p.currency,
      status: paymentStatus(p),
      method: p.method ?? null,
      paidAt: fromUnix(p.created_at) ?? new Date(),
    })
    .onConflictDoUpdate({
      target: payment.razorpayPaymentId,
      set: {
        status: sql`case when ${payment.status} in ('refunded', 'chargeback') then ${payment.status} else excluded.status end`,
        method: sql`coalesce(excluded.method, ${payment.method})`,
      },
    });
}

/** The Razorpay subscription a payment belongs to, for messages that only name the payment (refunds, disputes) */
export async function subscriptionOfPayment(p: { id: string; invoice_id?: string | null }) {
  const [known] = await db
    .select({ rz: subscription.razorpaySubscriptionId })
    .from(payment)
    .innerJoin(subscription, eq(subscription.id, payment.subscriptionId))
    .where(eq(payment.razorpayPaymentId, p.id))
    .limit(1);
  if (known?.rz) return known.rz;
  return p.invoice_id ? (await fetchInvoice(p.invoice_id)).subscription_id : null;
}

/** Plans on sale, lowest tier first, monthly before yearly */
export async function listPlans() {
  const rows = await db.select().from(plan).where(eq(plan.active, true)).orderBy(asc(plan.amountPaise));
  return rows.sort((a, b) => tierRank(a.tier) - tierRank(b.tier) || (a.interval === "monthly" ? -1 : 1));
}

/** An unpaid checkout can be paid at Razorpay for this long */
export const CHECKOUT_OPEN_MS = 24 * 60 * 60 * 1000;

/** Could Razorpay know something new about this one? Webhooks can be late, and they can't reach a laptop at all. */
function worthAsking(s: { status: SubscriptionStatus; createdAt: Date; currentEnd: Date | null }, now: number) {
  switch (s.status) {
    // Asked a day longer than it can be paid, for a payment in the last minute. Then Razorpay says it expired.
    case "created":
      return now - s.createdAt.getTime() < 2 * CHECKOUT_OPEN_MS;
    // Stopped, but still running for the time that was paid: it can be refunded
    case "cancelled":
      return (s.currentEnd?.getTime() ?? 0) > now;
    default:
      return CAN_CHARGE.includes(s.status);
  }
}

/**
 * Asks Razorpay about this user's plans that can still change, and saves the answers. True when something is different
 * now. Only on a real visit or in an action, never while a page is prepared in the background (it changes data).
 */
export async function refreshPlans(userId: string) {
  const rows = await db
    .select({ rz: subscription.razorpaySubscriptionId, status: subscription.status, currentEnd: subscription.currentEnd, createdAt: subscription.createdAt })
    .from(subscription)
    .where(and(eq(subscription.userId, userId), eq(subscription.provider, "razorpay")))
    .orderBy(desc(subscription.createdAt));
  // Refunded, but Razorpay didn't let us stop it: for us it's over, and there it could still charge
  const unstopped = await db.select({ rz: problem.subject }).from(problem).where(and(eq(problem.userId, userId), eq(problem.kind, "refund-still-running"), isNull(problem.solvedAt)));
  const now = Date.now();
  const ask = rows.filter((r) => r.rz && (worthAsking(r, now) || unstopped.some((u) => u.rz === r.rz))).slice(0, 5);
  const settled = (s: SubscriptionStatus) => s === "active" || s === "cancelled";
  const answers = await Promise.allSettled(ask.map((r) => syncById(r.rz!, { maxAgeMs: settled(r.status) ? 60_000 : 2000 })));
  const failed = answers.find((a) => a.status === "rejected");
  if (failed?.reason instanceof RazorpayError) tellRazorpay("billing-no-answer", failed.reason, { userId, technical: "GET /billing" });
  else if (failed) tellError(failed.reason, "GET /billing");
  return answers.reduce((changed, a, i) => {
    if (a.status === "rejected") return changed;
    const was = ask[i]!;
    return changed || (a.value !== null && (a.value.status !== was.status || a.value.currentEnd?.getTime() !== was.currentEnd?.getTime()));
  }, false);
}

/** The user's paid subscriptions, newest first, as we know them. For Razorpay's latest, call refreshPlans before. */
export async function paidSubscriptions(userId: string) {
  return db
    .select({
      id: subscription.id,
      tier: subscription.tier,
      status: subscription.status,
      currentStart: subscription.currentStart,
      currentEnd: subscription.currentEnd,
      cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
      createdAt: subscription.createdAt,
      planName: plan.name,
      planInterval: plan.interval,
      amountPaise: plan.amountPaise,
    })
    .from(subscription)
    .leftJoin(plan, eq(plan.id, subscription.planId))
    .where(and(eq(subscription.userId, userId), eq(subscription.provider, "razorpay")))
    .orderBy(desc(subscription.createdAt));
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

/**
 * The paid plan that stops this user from buying another one: it's running, starting, or Razorpay is still trying to
 * collect for it. A cancelled plan counts too while there's paid time left.
 */
export async function blockingSubscription(userId: string, tx: Tx | typeof db = db) {
  const rows = await tx
    .select({ id: subscription.id, tier: subscription.tier, provider: subscription.provider, status: subscription.status, currentEnd: subscription.currentEnd })
    .from(subscription)
    .where(and(eq(subscription.userId, userId), eq(subscription.provider, "razorpay")));
  const now = new Date();
  return rows.find((s) => ["authenticated", "active", "pending"].includes(s.status) || isLive(s, now)) ?? null;
}

export const inr = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
