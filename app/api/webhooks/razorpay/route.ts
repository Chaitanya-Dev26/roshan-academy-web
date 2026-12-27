import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { payment, plan, subscription, user, webhookEvent } from "@/db/schema";
import { env } from "@/lib/env";
import { subscriptionOfPayment, syncById } from "@/lib/billing";
import { failedPayment, SITE } from "@/lib/checkout";
import { payMethodTrouble } from "@/lib/problem-texts";
import { solved, tell, tellError, tellRazorpay } from "@/lib/problems";
import { RazorpayError, verifyWebhookSignature } from "@/lib/razorpay";
import { accessPausedEmail, cancellationEmail, paymentFailedEmail, sendEmail } from "@/lib/email";
import { dateFmt } from "@/lib/course-meta";

/**
 * Razorpay webhooks (https://razorpay.com/docs/webhooks/). For subscription events, refunds and lost disputes:
 * 1. verify X-Razorpay-Signature on the raw body, 2. skip events already handled (x-razorpay-event-id),
 * 3. ask Razorpay for the subscription and its paid bills and save that (so order doesn't matter),
 * 4. email the student on failures / cancellation.
 * Failed payments, disputes and ways to pay that are down only end up in Admin → Problems (lib/problems.ts).
 * After an error the answer is 500, so Razorpay sends it again (for 24 hours). Razorpay waits 5 seconds for a reply.
 */

const paymentEntity = z.object({
  id: z.string(),
  amount: z.number(),
  amount_refunded: z.number().nullish(),
  currency: z.string(),
  status: z.string(),
  method: z.string().nullish(),
  invoice_id: z.string().nullish(),
  created_at: z.number(),
  error_code: z.string().nullish(),
  error_description: z.string().nullish(),
  error_reason: z.string().nullish(),
  error_step: z.string().nullish(),
  error_source: z.string().nullish(),
});
const downtimeEntity = z.object({ id: z.string(), method: z.string(), status: z.string(), severity: z.string().nullish(), instrument: z.record(z.string(), z.unknown()).nullish() });

const eventSchema = z.object({
  event: z.string(),
  payload: z.object({
    subscription: z.object({ entity: z.object({ id: z.string(), notes: z.unknown().optional() }) }).optional(),
    payment: z.object({ entity: paymentEntity }).optional(),
    dispute: z.object({ entity: z.object({ id: z.string(), respond_by: z.number().nullish() }) }).optional(),
    "payment.downtime": z.object({ entity: downtimeEntity }).optional(),
  }),
});

function read(raw: string) {
  try {
    return eventSchema.safeParse(JSON.parse(raw)).data;
  } catch {
    return undefined;
  }
}

const isOurs = async (razorpaySubscriptionId: string) => {
  const [row] = await db.select({ id: subscription.id }).from(subscription).where(eq(subscription.razorpaySubscriptionId, razorpaySubscriptionId)).limit(1);
  return Boolean(row);
};

const PLACE = "POST /api/webhooks/razorpay";
/** What a message is about, in words */
const topic = (event: string) => (event.startsWith("refund.") ? "a refund" : event.includes("dispute") ? "a dispute" : event === "subscription.charged" ? "a payment" : event === "payment.failed" ? "a failed payment" : "a student's plan");

export async function POST(request: Request) {
  const raw = await request.text();
  try {
    return await handle(request, raw);
  } catch (e) {
    const event = read(raw)?.event ?? "unknown";
    if (e instanceof RazorpayError) tellRazorpay("webhook-incomplete", e, { subject: messageId(request, raw), once: true, details: { what: topic(event) }, technical: `${PLACE}, ${event}` });
    else tellError(e, `${PLACE}, ${event}`);
    return Response.json({ error: "Please send it again" }, { status: 500 });
  }
}

/** The same for every repeat of one message */
const messageId = (request: Request, raw: string) => request.headers.get("x-razorpay-event-id") ?? raw.slice(0, 100);

async function handle(request: Request, raw: string) {
  if (!verifyWebhookSignature(raw, request.headers.get("x-razorpay-signature"))) {
    // Nothing in it is used. But if it names one of our own subscriptions it's most likely real, so our secret is wrong.
    const claimed = raw.length < 50_000 ? read(raw)?.payload.subscription?.entity.id : undefined;
    if (claimed && (await isOurs(claimed))) tell("webhook-secret", { technical: `${PLACE}: 401, the signature doesn't match RAZORPAY_WEBHOOK_SECRET` });
    return Response.json({ error: "Invalid signature" }, { status: 401 });
  }
  const message = read(raw);
  if (!message) return Response.json({ ok: true, ignored: "unrecognised payload" });
  const { event, payload } = message;

  const eventId = request.headers.get("x-razorpay-event-id");
  if (eventId) {
    const [seen] = await db.select({ id: webhookEvent.id }).from(webhookEvent).where(eq(webhookEvent.id, eventId)).limit(1);
    if (seen) return Response.json({ ok: true, duplicate: true });
  }

  solved({ kinds: ["webhook-secret"] }); // this one was signed correctly
  const done = async (result: object) => {
    if (eventId) await db.insert(webhookEvent).values({ id: eventId, provider: "razorpay", event }).onConflictDoNothing();
    solved({ kinds: ["webhook-incomplete"], subject: messageId(request, raw) });
    return Response.json({ ok: true, ...result });
  };

  const trouble = payload["payment.downtime"]?.entity;
  if (trouble) {
    const what = payMethodTrouble(trouble);
    if (what && (event === "payment.downtime.started" || event === "payment.downtime.updated"))
      tell(what.kind, { subject: trouble.id, once: true, details: { what: what.what }, technical: `${PLACE}: ${event}, ${trouble.id}, ${trouble.severity ?? ""}` });
    if (event === "payment.downtime.resolved" || event === "payment.downtime.cancelled") solved({ kinds: ["pay-method-down", "pay-method-problems"], subject: trouble.id });
    return done({});
  }

  const paid = payload.payment?.entity;
  if (event === "payment.failed" && paid) {
    const rz = await subscriptionOfPayment(paid);
    if (rz) await failedPayment(paid, rz, PLACE);
    return done({ known: Boolean(rz) });
  }
  const dispute = payload.dispute?.entity;
  if (event.startsWith("payment.dispute.") && paid) await disputed(event, paid, dispute);

  const moneyBack = event === "refund.processed" || event === "payment.dispute.lost";
  const subId = event.startsWith("subscription.") ? payload.subscription?.entity.id : moneyBack && paid ? await subscriptionOfPayment(paid) : null;
  if (!subId) return Response.json({ ok: true, ignored: event });
  // Not one of ours (e.g. made elsewhere on the same Razorpay account): acknowledge so Razorpay doesn't retry
  if (!(await isOurs(subId))) {
    const notes = payload.subscription?.entity.notes;
    // Bought on this website, but the plan is gone here. The money isn't.
    if (event === "subscription.charged" && paid && notes && typeof notes === "object" && "site" in notes && notes.site === SITE)
      tell("paid-unknown", { subject: subId, ref: paid.id, details: { paise: paid.amount }, technical: `${PLACE}: ${event}, ${subId}, ${paid.id}` });
    return Response.json({ ok: true, ignored: "unknown subscription" });
  }

  const synced = await syncById(subId, {
    payment: event === "subscription.charged" ? paid : undefined,
    chargeback: event === "payment.dispute.lost" ? paid?.id : undefined,
  });
  if (synced) await notify(event, synced);
  // What we know is saved. An error makes Razorpay send this again, which fills in the rest.
  if (synced && !synced.complete) throw new RazorpayError(`${subId}: not every bill or payment could be read`, 0);
  return done({ known: Boolean(synced) });
}

/** A student told their bank that a payment was wrong */
async function disputed(event: string, paid: z.infer<typeof paymentEntity>, dispute?: { id: string; respond_by?: number | null }) {
  const [own] = await db
    .select({ userId: payment.userId, plan: plan.name })
    .from(payment)
    .leftJoin(subscription, eq(subscription.id, payment.subscriptionId))
    .leftJoin(plan, eq(plan.id, subscription.planId))
    .where(eq(payment.razorpayPaymentId, paid.id))
    .limit(1);
  if (!own) return;
  const about = {
    userId: own.userId,
    subject: paid.id,
    once: true,
    details: { plan: own.plan ?? undefined, paise: paid.amount, until: dispute?.respond_by ? dateFmt.format(new Date(dispute.respond_by * 1000)) : undefined },
    technical: `${PLACE}: ${event}, ${dispute?.id ?? ""}, ${paid.id}`,
  };
  if (event === "payment.dispute.created" || event === "payment.dispute.action_required") return tell("dispute-open", about);
  if (event === "payment.dispute.lost") tell("dispute-lost", about);
  if (event !== "payment.dispute.under_review") solved({ kinds: ["dispute-open"], subject: paid.id });
}

/** Emails only on a real change, so a repeated or late event doesn't email twice */
async function notify(event: string, s: NonNullable<Awaited<ReturnType<typeof syncById>>>) {
  if (s.previousStatus === s.status) return;
  const [u] = await db.select({ email: user.email }).from(user).where(eq(user.id, s.userId)).limit(1);
  if (!u) return;
  const billingUrl = `${env.BETTER_AUTH_URL}/billing`;
  const planName = s.planName ?? s.tier;
  if (event === "subscription.pending" && s.status === "pending") sendEmail(paymentFailedEmail(u.email, planName, billingUrl), s.userId);
  if (event === "subscription.halted" && s.status === "halted") sendEmail(accessPausedEmail(u.email, planName, billingUrl), s.userId);
  // A student who cancelled from the billing page was emailed then; this covers cancellations made elsewhere
  if (event === "subscription.cancelled" && s.status === "cancelled" && !s.cancelAtPeriodEnd) sendEmail(cancellationEmail(u.email, planName, s.currentEnd ? dateFmt.format(s.currentEnd) : null, billingUrl), s.userId);
}
