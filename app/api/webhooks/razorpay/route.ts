import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { subscription, user, webhookEvent } from "@/db/schema";
import { env } from "@/lib/env";
import { recordPayment, syncById } from "@/lib/billing";
import { verifyWebhookSignature } from "@/lib/razorpay";
import { accessPausedEmail, cancellationEmail, paymentFailedEmail, sendEmail } from "@/lib/email";
import { dateFmt } from "@/lib/course-meta";

/**
 * Razorpay webhooks (https://razorpay.com/docs/webhooks/). For every subscription event:
 * 1. verify X-Razorpay-Signature on the raw body, 2. skip events already handled (x-razorpay-event-id),
 * 3. re-fetch the subscription from Razorpay and save its current state (so order doesn't matter),
 * 4. record the payment on `subscription.charged`, and email the student on failures / cancellation.
 * Any error returns 500 so Razorpay retries (it retries for 24 hours). Razorpay waits 5 seconds for a reply.
 */

const paymentEntity = z.object({
  id: z.string(),
  amount: z.number(),
  currency: z.string(),
  status: z.string(),
  method: z.string().nullish(),
  created_at: z.number(),
});

const eventSchema = z.object({
  event: z.string(),
  payload: z.object({
    subscription: z.object({ entity: z.object({ id: z.string() }) }).optional(),
    payment: z.object({ entity: paymentEntity }).optional(),
  }),
});

export async function POST(request: Request) {
  const raw = await request.text();
  if (!verifyWebhookSignature(raw, request.headers.get("x-razorpay-signature"))) {
    return Response.json({ error: "Invalid signature" }, { status: 401 });
  }

  let json: unknown = null;
  try {
    json = JSON.parse(raw);
  } catch {}
  const parsed = eventSchema.safeParse(json);
  if (!parsed.success) return Response.json({ ok: true, ignored: "unrecognised payload" });
  const { event, payload } = parsed.data;

  const eventId = request.headers.get("x-razorpay-event-id");
  if (eventId) {
    const [seen] = await db.select({ id: webhookEvent.id }).from(webhookEvent).where(eq(webhookEvent.id, eventId)).limit(1);
    if (seen) return Response.json({ ok: true, duplicate: true });
  }

  const subId = payload.subscription?.entity.id;
  if (!event.startsWith("subscription.") || !subId) return Response.json({ ok: true, ignored: event });

  // Not one of ours (e.g. made elsewhere on the same Razorpay account): acknowledge so Razorpay doesn't retry
  const [ours] = await db.select({ id: subscription.id }).from(subscription).where(eq(subscription.razorpaySubscriptionId, subId)).limit(1);
  if (!ours) return Response.json({ ok: true, ignored: "unknown subscription" });

  try {
    const synced = await syncById(subId);
    if (synced) {
      if (event === "subscription.charged" && payload.payment) await recordPayment(synced, payload.payment.entity);
      await notify(event, synced);
    }
    if (eventId) await db.insert(webhookEvent).values({ id: eventId, provider: "razorpay", event }).onConflictDoNothing();
    return Response.json({ ok: true, known: Boolean(synced) });
  } catch (e) {
    console.error("[razorpay webhook] failed", event, e);
    return Response.json({ error: "Processing failed" }, { status: 500 });
  }
}

/** Emails only on a real change, so a repeated or late event doesn't email twice */
async function notify(event: string, s: NonNullable<Awaited<ReturnType<typeof syncById>>>) {
  if (s.previousStatus === s.status) return;
  const [u] = await db.select({ email: user.email }).from(user).where(eq(user.id, s.userId)).limit(1);
  if (!u) return;
  const billingUrl = `${env.BETTER_AUTH_URL}/billing`;
  const planName = s.planName ?? s.tier;
  if (event === "subscription.pending" && s.status === "pending") sendEmail(paymentFailedEmail(u.email, planName, billingUrl));
  if (event === "subscription.halted" && s.status === "halted") sendEmail(accessPausedEmail(u.email, planName, billingUrl));
  // A student who cancelled from the billing page was emailed then; this covers cancellations made elsewhere
  if (event === "subscription.cancelled" && s.status === "cancelled" && !s.cancelAtPeriodEnd) sendEmail(cancellationEmail(u.email, planName, s.currentEnd ? dateFmt.format(s.currentEnd) : null, billingUrl));
}
