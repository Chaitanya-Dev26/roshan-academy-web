"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/session";
import { cancelPlanOf } from "@/lib/checkout";

export type CancelState = { error?: string; done?: boolean } | undefined;

/** The student cancels their own paid plan. See lib/checkout.ts. */
export async function cancelPlan(subscriptionId: string): Promise<CancelState> {
  const result = await cancelPlanOf(await requireUser("/billing"), String(subscriptionId));
  if (result.done) refresh();
  return result;
}
