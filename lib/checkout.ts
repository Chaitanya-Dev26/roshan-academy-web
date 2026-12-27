import "server-only";
import { after } from "next/server";
import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { plan, subscription } from "@/db/schema";
import type { SubscriptionStatus } from "@/lib/access-rules";
import { blockingSubscription, CHECKOUT_OPEN_MS, lock, paymentsOpenFor, syncById, type SyncResult } from "@/lib/billing";
import { dateFmt } from "@/lib/course-meta";
import { cancellationEmail, sendEmail } from "@/lib/email";
import { env, razorpayKeys } from "@/lib/env";
import { note } from "@/lib/problem-mail";
import { failureReason, methodName, payMethodTrouble } from "@/lib/problem-texts";
import { solved, tell, tellError, tellRazorpay, type About } from "@/lib/problems";
import { createSubscription, fetchDowntimes, fetchInvoice, fetchPayment, publicKeyId, RazorpayError, verifyPaymentSignature, type RazorpayPayment } from "@/lib/razorpay";

/**
 * Buying and cancelling a plan. The server actions next to the pages check who's logged in and call these.
 * 1. openCheckout: our server creates the Razorpay subscription (with the secret key) and gives the browser only its
 *    id and our public key id. The price comes from our database, never from the browser.
 * 2. The student approves the mandate (UPI Autopay or card) and pays the first period in Razorpay's window.
 * 3. settleCheckout: we ask Razorpay if it's paid and save that. What the browser says can't unlock anything.
 * 4. cancelPlanOf: Razorpay stops at once, and the student keeps watching until the end of the time they paid for.
 */

export type Buyer = { id: string; name: string; email: string; role: string };

export type CheckoutTicket =
  | { ok: true; keyId: string; subscriptionId: string; description: string; prefill: { name: string; email: string } }
  | { ok: false; error: string; /** They already have a plan, so Billing is the page they need */ toBilling?: true };

/** Written on every plan at Razorpay, so that a message about one can be recognised as ours */
export const SITE = new URL(env.BETTER_AUTH_URL).host;

const TRY_LATER = "Razorpay isn't answering right now. Nothing was charged. Please try again in a minute.";

/** An open checkout is offered again for a bit less long than it can be paid, so it can't run out while someone pays */
const REUSE_MS = CHECKOUT_OPEN_MS - 60 * 60 * 1000;

/** Not running, but could still be paid or come back to life at Razorpay */
const LEFTOVER: SubscriptionStatus[] = ["created", "halted", "paused"];

export async function openCheckout(user: Buyer, planSlug: string): Promise<CheckoutTicket> {
  if (!paymentsOpenFor(user)) return { ok: false, error: "You can't buy a plan just yet. Payments open soon." };
  const [p] = await db.select().from(plan).where(and(eq(plan.slug, planSlug), eq(plan.active, true))).limit(1);
  const razorpayPlanId = p?.razorpayPlanId;
  if (!p || !razorpayPlanId) return { ok: false, error: "This plan isn't available." };

  const ticket = (subscriptionId: string): CheckoutTicket => ({ ok: true, keyId: publicKeyId(), subscriptionId, description: p.name, prefill: { name: user.name, email: user.email } });

  try {
    return await db.transaction(async (tx) => {
      // One checkout at a time: a double click or a second tab waits here, then finds what the first one made
      await lock(tx, `checkout:${user.id}`);

      // Ask Razorpay about everything that isn't settled. One of them may be paid without us having heard of it.
      const open = await tx
        .select({ rz: subscription.razorpaySubscriptionId, createdAt: subscription.createdAt })
        .from(subscription)
        .where(and(eq(subscription.userId, user.id), eq(subscription.provider, "razorpay"), inArray(subscription.status, ["authenticated", "active", "pending", ...LEFTOVER])))
        .orderBy(desc(subscription.createdAt));
      const current: { rz: string; createdAt: Date; now: SyncResult }[] = [];
      for (const { rz, createdAt } of open) {
        const now = rz ? await syncById(rz, { tx }) : null;
        if (rz && now) current.push({ rz, createdAt, now });
      }
      const hasPlan: CheckoutTicket = { ok: false, error: "You already have a plan. You can see it in Billing.", toBilling: true };
      if (await blockingSubscription(user.id, tx)) return hasPlan;

      // Same plan at the same price, opened today: continue with that one. Close all others, so only one can be paid.
      const again = current.find((c) => c.now.status === "created" && c.now.razorpayPlanId === razorpayPlanId && Date.now() - c.createdAt.getTime() < REUSE_MS);
      for (const c of current) {
        if (c === again || !LEFTOVER.includes(c.now.status)) continue;
        await syncById(c.rz, { tx, stop: true }).catch((e) => {
          if (!(e instanceof RazorpayError)) throw e;
          note(e, "razorpay"); // it runs out by itself, so that's no reason not to sell a plan
        });
      }
      // One of those may have been paid in another tab a moment before we closed it
      if (await blockingSubscription(user.id, tx)) return hasPlan;
      if (again) return ticket(again.rz);

      const rz = await createSubscription({ planId: razorpayPlanId, period: p.interval, payBefore: new Date(Date.now() + CHECKOUT_OPEN_MS), notes: { userId: user.id, plan: p.slug, site: SITE } });
      await tx.insert(subscription).values({ userId: user.id, tier: p.tier, provider: "razorpay", status: "created", planId: p.id, razorpaySubscriptionId: rz.id });
      solved({ kinds: ["buy-no-answer", "razorpay-keys"] }, { kinds: ["buy-refused"], userId: user.id });
      return ticket(rz.id);
    });
  } catch (e) {
    if (!(e instanceof RazorpayError)) throw e;
    const refused = e.status >= 400 && e.status < 500 && e.status !== 429;
    tellRazorpay(refused ? "buy-refused" : "buy-no-answer", e, { userId: user.id, details: { plan: p.name, paise: p.amountPaise }, technical: `POST /checkout/${p.slug}` });
    return { ok: false, error: TRY_LATER };
  }
}

const paidInput = z.object({
  razorpay_payment_id: z.string().min(1).max(100),
  razorpay_subscription_id: z.string().min(1).max(100),
  razorpay_signature: z.string().min(1).max(200),
});

/**
 * After Razorpay's window says "paid". Only Razorpay's own answer to our server counts. The signature from the browser
 * is checked too, but a student who really paid isn't turned away if it doesn't match. That happened in the first test
 * payments: for a day after the key secret was changed, the old one works too, and Razorpay signed with that one.
 */
export async function settleCheckout(userId: string, input: unknown, { waitMs = 1500, laterMs = [5000, 10_000, 15_000, 25_000] } = {}): Promise<{ status: SubscriptionStatus | "unknown" }> {
  const parsed = paidInput.safeParse(input);
  if (!parsed.success) return { status: "unknown" };
  const { razorpay_payment_id, razorpay_subscription_id, razorpay_signature } = parsed.data;

  // Only a checkout this user opened
  const [own] = await db
    .select({ rz: subscription.razorpaySubscriptionId, createdAt: subscription.createdAt, plan: plan.name, paise: plan.amountPaise })
    .from(subscription)
    .leftJoin(plan, eq(plan.id, subscription.planId))
    .where(and(eq(subscription.userId, userId), eq(subscription.razorpaySubscriptionId, razorpay_subscription_id)))
    .limit(1);
  if (!own?.rz) return { status: "unknown" };
  const rz = own.rz;
  const signed = verifyPaymentSignature(razorpay_payment_id, rz, razorpay_signature);
  const about: About = { userId, subject: rz, ref: razorpay_payment_id, details: { plan: own.plan ?? undefined, paise: own.paise ?? undefined }, technical: `POST /checkout, ${razorpay_payment_id}` };

  // Right after paying, Razorpay can take a few seconds to start the subscription
  let status: SubscriptionStatus | "unknown" = "unknown";
  for (let i = 0; i < 4 && status !== "active"; i++) {
    if (i) await new Promise((r) => setTimeout(r, waitMs));
    // The first time, a webhook may have asked a moment ago
    const synced = await syncById(rz, { maxAgeMs: i ? 0 : 1000 }).catch((e) => (console.warn("[checkout] not confirmed yet:", e instanceof RazorpayError ? e.message : "database"), null));
    status = synced?.status ?? status;
  }

  // Only for new checkouts that are really paid, so nobody can fill Sentry with made-up signatures
  if (status === "active" && signed) solved({ kinds: ["paid-other-key"] });
  else if (status === "active" && Date.now() - own.createdAt.getTime() < CHECKOUT_OPEN_MS)
    tell("paid-other-key", { ...about, technical: `${about.technical}, ${rz}: the signature doesn't match RAZORPAY_KEY_SECRET` });
  else if (status !== "active") afterwards(() => keepLooking(rz, razorpay_payment_id, signed, about, laterMs));
  return { status };
}

/**
 * The browser says "paid", but the plan isn't open. Looks for another minute, also when the student has closed the page.
 * If it still isn't open then, we hear about it.
 */
async function keepLooking(rz: string, paymentId: string, signed: boolean, about: About, waits: number[]) {
  let last: unknown;
  let status = "";
  for (const ms of waits) {
    await new Promise((r) => setTimeout(r, ms));
    last = undefined;
    status = (await syncById(rz, { maxAgeMs: Math.min(1000, ms) }).catch((e) => ((last = e), null)))?.status ?? "";
    if (status && status !== "created" && status !== "authenticated") return; // open, or stopped meanwhile
  }
  if (last instanceof RazorpayError) return tellRazorpay("paid-no-answer", last, about);
  if (last) return tellError(last, "POST /checkout");
  // Anyone can claim that they paid. Razorpay's signature or its own list of payments proves it.
  if (signed || (await isPaid(paymentId, rz).catch(() => false))) tell("paid-unconfirmed", { ...about, technical: `${about.technical}: ${rz} is still "${status}"` });
}

async function isPaid(paymentId: string, rz: string) {
  const p = await fetchPayment(paymentId);
  return ["authorized", "captured"].includes(p.status) && Boolean(p.invoice_id) && (await fetchInvoice(p.invoice_id!)).subscription_id === rz;
}

/** After the answer, so that the student doesn't wait */
function afterwards(task: () => Promise<unknown>) {
  const run = () => task().catch((e) => tellError(e, "POST /checkout"));
  try {
    after(run);
  } catch {
    void run(); // not inside a request, e.g. in a test
  }
}

/** Razorpay refused a payment and told the student why. Saved for the admin; a failed renewal is told as one. */
export async function failedPayment(p: RazorpayPayment, rz: string, place: string) {
  const [own] = await db
    .select({ userId: subscription.userId, status: subscription.status, start: subscription.currentStart, plan: plan.name })
    .from(subscription)
    .leftJoin(plan, eq(plan.id, subscription.planId))
    .where(eq(subscription.razorpaySubscriptionId, rz))
    .limit(1);
  if (!own) return;
  const why = failureReason(p);
  const technical = [`${place}: payment.failed`, p.method, p.id, p.error_code, p.error_reason, p.error_step, p.error_source].filter(Boolean).join(", ");
  const about: About = { userId: own.userId, ref: p.id, technical, details: { plan: own.plan ?? undefined, paise: p.amount, method: methodName(p.method), ...why } };
  if (["active", "pending", "halted"].includes(own.status)) {
    // The first try failed and the second one worked: that's no renewal, and it's settled
    if (own.start && p.created_at * 1000 < own.start.getTime() + 24 * 60 * 60 * 1000) return;
    return tell("renewal-failed", { ...about, subject: rz });
  }

  // Is it Razorpay's fault? It keeps a list of ways to pay that don't work at the moment.
  if (!why.own && (p.method === "upi" || p.method === "card")) {
    const down = (await fetchDowntimes(p.method).catch(() => [])).find((d) => payMethodTrouble(d)?.kind === "pay-method-down");
    if (down) {
      const { kind, what } = payMethodTrouble(down)!;
      tell(kind, { subject: down.id, ref: p.id, once: true, details: { what }, technical: `GET /payments/downtimes: ${down.id}, ${down.severity ?? ""}` });
      about.details!.reason = `${why.reason} Razorpay says that ${what} payments don't work right now, so it isn't your website.`;
    }
  }
  tell("payment-failed", about);
}

/** The student's browser says that a payment failed. We only believe Razorpay. (On the live site its webhook says it too.) */
export async function checkFailedPayment(userId: string, subscriptionId: string, paymentId: string) {
  if (!/^pay_\w{1,40}$/.test(paymentId)) return;
  const [own] = await db.select({ id: subscription.id }).from(subscription).where(and(eq(subscription.userId, userId), eq(subscription.razorpaySubscriptionId, subscriptionId))).limit(1);
  if (!own) return;
  const p = await fetchPayment(paymentId).catch(() => null);
  if (p?.status === "failed") await failedPayment(p, subscriptionId, "POST /checkout");
}

/** Razorpay's window didn't load in the student's browser */
export async function windowBlocked(userId: string, planSlug: string) {
  const [p] = await db.select({ name: plan.name, paise: plan.amountPaise }).from(plan).where(eq(plan.slug, planSlug)).limit(1);
  if (p) tell("window-blocked", { userId, details: { plan: p.name, paise: p.paise }, technical: `POST /checkout/${planSlug}: checkout.razorpay.com/v1/checkout.js didn't load` });
}

/** The student cancels. They keep the time they paid for; a plan with an unpaid renewal ends now. */
export async function cancelPlanOf(user: { id: string; email: string }, subscriptionId: string): Promise<{ error?: string; done?: true }> {
  if (!z.uuid().safeParse(subscriptionId).success) return { error: "Unknown plan" };
  const [own] = await db
    .select({ rz: subscription.razorpaySubscriptionId, cancelled: subscription.cancelAtPeriodEnd, plan: plan.name })
    .from(subscription)
    .leftJoin(plan, eq(plan.id, subscription.planId))
    .where(and(eq(subscription.id, subscriptionId), eq(subscription.userId, user.id), eq(subscription.provider, "razorpay")))
    .limit(1);
  const rz = own?.rz;
  if (!rz) return { error: "Unknown plan" };
  if (own.cancelled) return { done: true };
  const about: About = { userId: user.id, subject: rz, details: { plan: own.plan ?? undefined }, technical: "POST /billing" };
  if (!razorpayKeys) return { error: "Payments aren't connected, so this plan can't be cancelled here right now." };

  try {
    const ended = await db.transaction(async (tx) => {
      const now = await syncById(rz, { tx, stop: true });
      if (now?.stopped) await tx.update(subscription).set({ cancelAtPeriodEnd: true }).where(eq(subscription.id, subscriptionId));
      return now;
    });
    // Razorpay doesn't know it with the keys we have now, so we couldn't stop it. Then don't say we did.
    if (ended && !ended.stopped && ["authenticated", "active", "pending", "halted", "paused"].includes(ended.status)) {
      tell("cancel-unknown", { ...about, technical: `POST /billing: Razorpay doesn't know ${rz} with the current keys` });
      return { error: "We couldn't cancel this plan. Please contact us and we'll do it for you." };
    }
    // No email when it had ended before, e.g. a second click or cancelled at Razorpay
    if (ended?.stopped) {
      const until = ended.currentEnd && ended.currentEnd > new Date() ? dateFmt.format(ended.currentEnd) : null;
      sendEmail(cancellationEmail(user.email, ended.planName ?? "your", until, `${env.BETTER_AUTH_URL}/billing`), user.id);
    }
    return { done: true };
  } catch (e) {
    if (!(e instanceof RazorpayError)) throw e;
    tellRazorpay("cancel-no-answer", e, about);
    return { error: "Razorpay couldn't cancel this plan right now. Please try again in a minute." };
  }
}
