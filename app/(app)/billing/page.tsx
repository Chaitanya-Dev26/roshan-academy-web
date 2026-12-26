import type { Metadata } from "next";
import { Suspense } from "react";
import { requireUser } from "@/lib/session";
import { getAccess } from "@/lib/access";
import { isLive } from "@/lib/access-rules";
import { inr, listPlans, paidSubscriptions, paymentsFor } from "@/lib/billing";
import { razorpayEnabled } from "@/lib/env";
import { pricing } from "@/lib/content";
import { dateFmt, tierLabels, tiers } from "@/lib/course-meta";
import { planSummary } from "@/lib/plan-summary";
import { PaymentRow } from "@/components/admin/PaymentRow";
import PlanCards, { type PlanOption } from "@/components/billing/PlanCards";
import { ActionButton } from "@/components/kit/Modal";
import { h2 } from "@/components/kit/styles";
import { Card, Empty, Notice, Page, PageSkeleton, Status, type StatusState } from "@/components/kit/ui";
import { cancelPlan } from "./actions";

export const metadata: Metadata = { title: "Billing" };

export default function BillingPage({ searchParams }: PageProps<"/billing">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Billing searchParams={searchParams} />
    </Suspense>
  );
}

const statuses: Record<string, { state: StatusState; label: string }> = {
  created: { state: "off", label: "Not paid" },
  authenticated: { state: "half", label: "Starting" },
  active: { state: "on", label: "Active" },
  pending: { state: "alert", label: "Payment failed, trying again" },
  halted: { state: "alert", label: "Paused" },
  paused: { state: "off", label: "Paused" },
  cancelled: { state: "off", label: "Cancelled" },
  completed: { state: "off", label: "Ended" },
  expired: { state: "off", label: "Ended" },
};

async function Billing({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser("/billing");
  const welcome = (await searchParams).welcome === "1";
  // Refresh from Razorpay first, then read access (so it reflects what was just paid)
  const subs = await paidSubscriptions(user.id, { refresh: true });
  const [access, payments, plans] = await Promise.all([getAccess(user.id), paymentsFor(user.id), listPlans()]);

  const now = new Date();
  const current = subs.find((s) => s.status === "authenticated" || isLive({ ...s, provider: "razorpay" }, now));
  const isAdmin = user.role === "admin";
  const summary = planSummary(access);

  const options: PlanOption[] = tiers.flatMap((t) => {
    const find = (interval: "monthly" | "yearly") => {
      const p = plans.find((x) => x.tier === t && x.interval === interval);
      return p ? { slug: p.slug, paise: p.amountPaise } : null;
    };
    const [monthly, yearly] = [find("monthly"), find("yearly")];
    if (!monthly && !yearly) return [];
    const copy = pricing.plans.find((x) => x.name.toLowerCase() === t);
    return [{ name: tierLabels[t], tagline: copy?.tagline ?? "", features: copy?.features ?? [], popular: Boolean(copy?.featured), monthly, yearly }];
  });

  return (
    <Page title="Billing" subtitle="Your plan, and every payment you've made.">
      <div className="space-y-8">
        {welcome && current && (
          <Notice tone="success">
            {current.status === "active"
              ? `Payment received. Your ${current.planName ?? "new"} plan is active. Enjoy the course!`
              : "Payment received. Your plan is starting, which usually takes less than a minute. Refresh this page to check."}
          </Notice>
        )}
        {isAdmin && <Notice>You&apos;re an admin, so every lesson is open to you. Below is what students see.</Notice>}

        <Card id="plan-h" title="Your plan">
          {current ? (
            <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
              <div>
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="text-[19px] font-semibold">{current.planName ?? tierLabels[current.tier]}</span>
                  <Status state={current.cancelAtPeriodEnd ? "half" : statuses[current.status]!.state}>{current.cancelAtPeriodEnd ? "Cancelled, still running" : statuses[current.status]!.label}</Status>
                </p>
                <p className="mt-1.5 text-[14px] text-muted">
                  {current.amountPaise ? `${inr(current.amountPaise)} a ${current.planInterval === "yearly" ? "year" : "month"}. ` : ""}
                  {describe(current)}
                </p>
              </div>
              {["active", "pending", "authenticated"].includes(current.status) && !current.cancelAtPeriodEnd && (
                <ActionButton
                  action={cancelPlan.bind(null, current.id)}
                  confirm={{
                    title: "Cancel your plan?",
                    body:
                      current.status === "authenticated"
                        ? "It hasn't started yet, so it ends now."
                        : `You can keep watching until ${current.currentEnd ? dateFmt.format(current.currentEnd) : "the end of the time you paid for"}, and you won't be charged again.`,
                    label: "Cancel plan",
                    cancel: "Keep my plan",
                  }}
                >
                  Cancel plan
                </ActionButton>
              )}
            </div>
          ) : (
            <div>
              <p className="text-[19px] font-semibold">{isAdmin && !access.tier ? "Admin" : summary.title}</p>
              <p className="mt-1 text-[14px] text-muted">{isAdmin && !access.tier ? "You don't need a plan." : access.tier ? summary.detail : "You can watch the free previews. Choose a plan to open the course."}</p>
            </div>
          )}
        </Card>

        {!current && (
          <section aria-labelledby="choose-h">
            <h2 id="choose-h" className={`${h2} mb-4`}>
              Choose a plan
            </h2>
            {options.length === 0 ? (
              <Card>
                <Empty icon="billing" title="Plans are coming soon" />
              </Card>
            ) : (
              <>
                {!razorpayEnabled && (
                  <div className="mb-5">
                    <Notice>You can&apos;t buy a plan just yet. Payments open soon, so please check back.</Notice>
                  </div>
                )}
                <PlanCards plans={options} yearlyNote={pricing.yearlyBadge} canBuy={razorpayEnabled} />
              </>
            )}
          </section>
        )}

        <Card id="history-h" title="Payments" flush>
          {payments.length === 0 ? (
            <Empty icon="billing" title="No payments yet">
              Every payment you make is listed here.
            </Empty>
          ) : (
            <ul className="divide-y divide-line">
              {payments.map((p) => (
                <PaymentRow key={p.id} payment={p} />
              ))}
            </ul>
          )}
        </Card>
      </div>
    </Page>
  );
}

function describe(s: { status: string; currentEnd: Date | null; cancelAtPeriodEnd: boolean }) {
  const end = s.currentEnd ? dateFmt.format(s.currentEnd) : null;
  if (s.status === "authenticated") return "Payment received. Your plan is starting, usually within a minute.";
  if (s.status === "pending") return "Your last payment didn't go through. Razorpay is trying again, and you can keep watching meanwhile.";
  if (s.status === "cancelled" || s.cancelAtPeriodEnd) return end ? `You can keep watching until ${end}, and you won't be charged again.` : "";
  return end ? `Renews on ${end}.` : "";
}
