"use server";

import { after } from "next/server";
import { tellError } from "@/lib/problems";
import { requireUser } from "@/lib/session";
import { checkFailedPayment, openCheckout, settleCheckout, windowBlocked, type CheckoutTicket } from "@/lib/checkout";

/** Buying a plan: these only check who's logged in, and bring them back here after logging in. See lib/checkout.ts. */

export async function startCheckout(planSlug: string): Promise<CheckoutTicket> {
  const slug = String(planSlug);
  return openCheckout(await requireUser(`/checkout/${encodeURIComponent(slug)}`), slug);
}

export async function confirmCheckout(input: unknown) {
  const user = await requireUser("/billing?welcome=1");
  return settleCheckout(user.id, input);
}

/** For Admin → Problems. The work happens after the answer, so that a second try to pay never waits for it. */
export async function paymentFailed(subscriptionId: string, paymentId: string) {
  const user = await requireUser("/billing");
  after(() => checkFailedPayment(user.id, String(subscriptionId), String(paymentId)).catch((e) => tellError(e, "POST /checkout")));
}

export async function windowDidNotOpen(planSlug: string) {
  const user = await requireUser("/billing");
  after(() => windowBlocked(user.id, String(planSlug)).catch((e) => tellError(e, "POST /checkout")));
}
