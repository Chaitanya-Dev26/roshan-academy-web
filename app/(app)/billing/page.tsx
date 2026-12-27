import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/session";
import { getAccess } from "@/lib/access";
import { isLive } from "@/lib/access-rules";
import { inr, listPlans, paidSubscriptions, paymentsFor, paymentsOpenFor, refreshPlans } from "@/lib/billing";
import { pricing } from "@/lib/content";
import { dateFmt, tierLabels, tiers } from "@/lib/course-meta";
import { planSummary } from "@/lib/plan-summary";
import { PaymentRow } from "@/components/admin/PaymentRow";
import PaymentCheck from "@/components/billing/PaymentCheck";
import PlanCards, { type PlanOption } from "@/components/billing/PlanCards";
import RefreshOnce from "@/components/billing/RefreshOnce";
import { ActionButton } from "@/components/kit/Modal";
import { h2, link } from "@/components/kit/styles";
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
  // Next also prepares this page while its link is on the screen. Only a real visit should ask Razorpay and save things.
  await connection();
  // Ask Razorpay first, then read what we have
  const changed = await refreshPlans(user.id);
  const [subs, access, payments, plans] = await Promise.all([paidSubscriptions(user.id), getAccess(user.id), paymentsFor(user.id), listPlans()]);

  const now = new Date();
  const current = subs.find((s) => s.status === "authenticated" || isLive({ ...s, provider: "razorpay" }, now));
  const isAdmin = user.role === "admin";
  const summary = planSummary(access);
  const cancelled = current && (current.cancelAtPeriodEnd || current.status === "cancelled" || current.status === "completed");
  const canBuy = paymentsOpenFor(user);
  // Back from paying, but Razorpay hasn't confirmed it yet
  const checking = welcome && !current;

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
        {changed && <RefreshOnce />}
        {welcome && current?.status === "active" && !cancelled && <Notice tone="success">{`Payment received. Your ${tierLabels[current.tier]} plan is active. Enjoy the course!`}</Notice>}
        {current?.status === "authenticated" && <PaymentCheck>Your plan is starting, which usually takes less than a minute.</PaymentCheck>}
        {checking && (
          <PaymentCheck>
            <span className="font-medium">We&apos;re checking your payment with Razorpay.</span> If money was taken, your plan shows up here within a few minutes. Please don&apos;t pay again.{" "}
            <Link href="/billing" className={link}>
              I didn&apos;t pay
            </Link>
          </PaymentCheck>
        )}
        {isAdmin && <Notice>You&apos;re an admin, so every lesson is open to you. Below is what students see.</Notice>}

        <Card id="plan-h" title="Your plan">
          {current ? (
            <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
              <div>
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="text-[19px] font-semibold">{current.planName ?? tierLabels[current.tier]}</span>
                  <Status state={cancelled ? "half" : statuses[current.status]!.state}>{cancelled ? "Cancelled" : statuses[current.status]!.label}</Status>
                </p>
                {cancelled ? (
                  <p className="mt-1.5 text-pretty text-[14px] text-muted">
                    You can watch your modules until <span className="font-medium text-fg">{current.currentEnd ? dateFmt.format(current.currentEnd) : "the end of the time you paid for"}</span>. You won&apos;t be charged again. After that day you can buy a plan again, and your progress stays saved.
                  </p>
                ) : (
                  <p className="mt-1.5 text-[14px] text-muted">
                    {current.amountPaise ? `${inr(current.amountPaise)} a ${current.planInterval === "yearly" ? "year" : "month"}. ` : ""}
                    {describe(current)}
                  </p>
                )}
              </div>
              {["active", "pending", "authenticated"].includes(current.status) && !cancelled && (
                <ActionButton
                  action={cancelPlan.bind(null, current.id)}
                  confirm={{
                    title: `Cancel your ${tierLabels[current.tier]} plan?`,
                    body: cancelText(current, now),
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
              <p className="mt-1 text-[14px] text-muted">{isAdmin && !access.tier ? "You don't need a plan." : access.tier ? summary.detail : `You can watch the free previews${checking ? " in the meantime." : ". Choose a plan to open the course."}`}</p>
            </div>
          )}
        </Card>

        {!current && !checking && (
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
                {!canBuy && (
                  <div className="mb-5">
                    <Notice>You can&apos;t buy a plan just yet. Payments open soon, so please check back.</Notice>
                  </div>
                )}
                <PlanCards plans={options} yearlyNote={pricing.yearlyBadge} canBuy={canBuy} />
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

/** A plan that isn't cancelled */
function describe(s: { status: string; currentEnd: Date | null }) {
  if (s.status === "authenticated") return "Your plan is starting.";
  if (s.status === "pending") return "Your last payment didn't go through. Razorpay is trying again, and you can keep watching meanwhile.";
  return s.currentEnd ? `Renews on ${dateFmt.format(s.currentEnd)}.` : "";
}

/** What the student agrees to in the "Cancel your plan?" dialog */
function cancelText(s: { status: string; currentEnd: Date | null; planInterval: "monthly" | "yearly" | null }, now: Date) {
  if (s.status === "authenticated") return "Your plan hasn't started yet. If your payment goes through in the meantime, you keep the time you paid for. You won't be charged again.";
  // A failed renewal: the time that was paid for is over
  if (!s.currentEnd || s.currentEnd <= now) return "Your last payment didn't go through, so your plan ends now. Razorpay stops trying, and you won't be charged again.";
  return (
    <>
      You&apos;ve paid until <strong className="font-semibold text-fg">{dateFmt.format(s.currentEnd)}</strong> and can watch until then. You won&apos;t be charged again. This {s.planInterval === "yearly" ? "year" : "month"} isn&apos;t refunded.
    </>
  );
}
