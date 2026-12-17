import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/session";
import { getAccess } from "@/lib/access";
import { isLive } from "@/lib/access-rules";
import { inr, listPlans, paidSubscriptions, paymentsFor } from "@/lib/billing";
import { razorpayEnabled } from "@/lib/env";
import { pricing } from "@/lib/content";
import { dateFmt, tierLabels, tiers } from "@/lib/course-meta";
import { LearnSkeleton, planSummary } from "@/components/learn/LearnUI";
import { Notice } from "@/components/auth/fields";
import { CancelPlanButton } from "@/components/billing/CancelPlanButton";
import { Card, PageHeader, pageClass, StatusDot } from "@/components/admin/AdminUI";
import { buttonClass } from "@/components/ui/styles";
import { cancelPlan } from "./actions";

export const metadata: Metadata = { title: "Billing" };

export default function BillingPage({ searchParams }: PageProps<"/billing">) {
  return (
    <Suspense fallback={<LearnSkeleton />}>
      <Billing searchParams={searchParams} />
    </Suspense>
  );
}

const statusLabel: Record<string, string> = {
  created: "Not paid",
  authenticated: "Activating",
  active: "Active",
  pending: "Payment retrying",
  halted: "Paused",
  paused: "Paused",
  cancelled: "Cancelled",
  completed: "Ended",
  expired: "Expired",
};

async function Billing({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser("/billing");
  const welcome = (await searchParams).welcome === "1";
  // Refresh from Razorpay first, then read access (so it reflects what was just paid)
  const subs = await paidSubscriptions(user.id, { refresh: true });
  const [access, payments, plans] = await Promise.all([getAccess(user.id), paymentsFor(user.id), listPlans()]);

  const now = new Date();
  const current = subs.find((s) => s.status === "authenticated" || isLive({ ...s, provider: "razorpay" }, now));
  const canBuy = !current;
  const plan = planSummary(access);

  const active = current?.status === "active" && !current.cancelAtPeriodEnd;

  return (
    <div className={pageClass}>
      <PageHeader title="Billing" subtitle="Your plan, and every payment you've made." />

      {welcome && current && (
        <div className="mt-6">
          <Notice tone="success">
            {current.status === "active"
              ? `Payment successful. Your ${current.planName ?? "new"} plan is active. Enjoy the course!`
              : "Payment received. Your plan is being activated, which usually takes under a minute. Refresh this page to check."}
          </Notice>
        </div>
      )}

      <div className="mt-8">
        <Card title="Your plan">
          {current ? (
            <div className="flex flex-wrap items-start justify-between gap-6">
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <h3 className="text-lg font-medium">{current.planName ?? tierLabels[current.tier]}</h3>
                  <StatusDot tone={active ? "up" : current.status === "pending" ? "down" : "muted"}>{statusLabel[current.status]}</StatusDot>
                </div>
                {current.amountPaise ? (
                  <p className="mt-1 font-mono text-sm tabular-nums text-fg/70">
                    {inr(current.amountPaise)} <span className="font-sans text-muted">/ {current.planInterval === "yearly" ? "year" : "month"}</span>
                  </p>
                ) : null}
                <p className="mt-3 text-sm text-fg/65">{describe(current)}</p>
              </div>
              {["active", "pending", "authenticated"].includes(current.status) && !current.cancelAtPeriodEnd && (
                <CancelPlanButton
                  action={cancelPlan.bind(null, current.id)}
                  confirm={
                    current.status === "authenticated"
                      ? "Cancel this plan? It hasn't started yet, so it ends now."
                      : `Cancel your plan? You keep access until ${current.currentEnd ? dateFmt.format(current.currentEnd) : "the end of this period"} and won't be charged again.`
                  }
                />
              )}
            </div>
          ) : (
            <div>
              <h3 className="text-lg font-medium">{plan.title}</h3>
              <p className="mt-1 text-sm text-fg/60">{access.tier ? plan.detail : "Choose a plan below to unlock the full course."}</p>
            </div>
          )}
        </Card>
      </div>

      {canBuy && (
        <section aria-labelledby="choose-h" className="mt-8">
          <h2 id="choose-h" className="mb-3 text-sm font-medium">
            Choose a plan
          </h2>
          {!razorpayEnabled || plans.length === 0 ? (
            <p className="rounded-lg border border-line bg-surface px-6 py-8 text-center text-sm text-muted">Payments aren&apos;t switched on yet. Please check back soon.</p>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
              {tiers.map((t) => {
                const monthly = plans.find((p) => p.tier === t && p.interval === "monthly");
                const yearly = plans.find((p) => p.tier === t && p.interval === "yearly");
                if (!monthly && !yearly) return null;
                const copy = pricing.plans.find((x) => x.name.toLowerCase() === t);
                return (
                  <li key={t} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 px-5 py-4">
                    <div className="min-w-0 flex-1 basis-60">
                      <p className="flex items-center gap-2.5 text-sm font-medium">
                        {tierLabels[t]}
                        {copy?.featured && <span className="rounded border border-accent/40 px-1.5 py-px text-[11px] font-normal text-accent-soft">Most popular</span>}
                      </p>
                      {copy?.tagline && <p className="mt-0.5 text-[13px] text-fg/60">{copy.tagline}</p>}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {yearly && (
                        <Link href={`/checkout/${yearly.slug}`} className={buttonClass("ghost")}>
                          <span className="font-mono tabular-nums">{inr(yearly.amountPaise)}</span> / year
                          {pricing.yearlyBadge && <span className="text-xs font-normal text-up">{pricing.yearlyBadge}</span>}
                        </Link>
                      )}
                      {monthly && (
                        <Link href={`/checkout/${monthly.slug}`} className={buttonClass(copy?.featured ? "primary" : "ghost")}>
                          <span className="font-mono tabular-nums">{inr(monthly.amountPaise)}</span> / month
                        </Link>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      <section aria-labelledby="history-h" className="mt-8">
        <h2 id="history-h" className="mb-3 text-sm font-medium">
          Payment history
        </h2>
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="border-b border-line text-xs text-muted">
              <tr>
                <th className="px-5 py-2.5 font-normal">Date</th>
                <th className="px-5 py-2.5 font-normal">Plan</th>
                <th className="px-5 py-2.5 text-right font-normal">Amount</th>
                <th className="px-5 py-2.5 font-normal">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="px-5 py-3">{dateFmt.format(p.paidAt)}</td>
                  <td className="px-5 py-3 text-fg/70">{p.planName ?? "—"}</td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums">{inr(p.amountPaise)}</td>
                  <td className="px-5 py-3">
                    <StatusDot tone={p.status === "captured" ? "up" : p.status === "failed" ? "down" : "muted"}>
                      <span className="capitalize">{p.status === "captured" ? "Paid" : p.status}</span>
                      {p.method ? ` · ${p.method}` : ""}
                    </StatusDot>
                  </td>
                </tr>
              ))}
              {payments.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-5 py-8 text-center text-muted">
                    No payments yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function describe(s: { status: string; currentEnd: Date | null; cancelAtPeriodEnd: boolean }) {
  const end = s.currentEnd ? dateFmt.format(s.currentEnd) : null;
  if (s.status === "authenticated") return "Payment received. Activating your plan, usually within a minute.";
  if (s.status === "pending") return "Your last renewal payment failed. Razorpay is retrying, and your access continues meanwhile.";
  if (s.status === "cancelled" || s.cancelAtPeriodEnd) return end ? `Cancelled. You keep access until ${end}, with no more charges.` : "Cancelled.";
  return end ? `Renews automatically on ${end}.` : "Active.";
}
