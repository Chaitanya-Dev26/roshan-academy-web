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

  return (
    <div className="mx-auto max-w-[1000px] px-5 py-12 md:px-10 md:py-16">
      <h1 className="text-[clamp(2rem,4vw,3rem)] font-semibold leading-tight tracking-[-0.04em]">
        Billing<span className="font-serif font-normal italic">.</span>
      </h1>

      {welcome && current && (
        <div className="mt-6">
          <Notice tone="success">
            {current.status === "active"
              ? `Payment successful. Your ${current.planName ?? "new"} plan is active. Enjoy the course!`
              : "Payment received. Your plan is being activated, which usually takes under a minute. Refresh this page to check."}
          </Notice>
        </div>
      )}

      <section aria-labelledby="plan-h" className="mt-10 rounded-2xl border border-line bg-white/[0.015] p-6">
        <p id="plan-h" className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
          Your plan
        </p>
        {current ? (
          <div className="mt-4 flex flex-wrap items-start justify-between gap-6">
            <div>
              <h2 className="text-2xl font-medium">{current.planName ?? tierLabels[current.tier]}</h2>
              <p className="mt-1 text-sm text-fg/60">
                {current.amountPaise ? `${inr(current.amountPaise)} / ${current.planInterval === "yearly" ? "year" : "month"} · ` : ""}
                <span className={current.status === "active" && !current.cancelAtPeriodEnd ? "text-up" : "text-fg/80"}>{statusLabel[current.status]}</span>
              </p>
              <p className="mt-3 text-sm text-fg/70">{describe(current)}</p>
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
          <div className="mt-4">
            <h2 className="text-2xl font-medium">{plan.title}</h2>
            <p className="mt-1 text-sm text-fg/60">{access.tier ? plan.detail : "Choose a plan below to unlock the full course."}</p>
          </div>
        )}
      </section>

      {canBuy && (
        <section aria-labelledby="choose-h" className="mt-10">
          <h2 id="choose-h" className="text-lg font-medium">
            Choose a plan
          </h2>
          {!razorpayEnabled || plans.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-line px-6 py-8 text-center text-sm text-muted">Payments aren&apos;t switched on yet. Please check back soon.</p>
          ) : (
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              {tiers.map((t) => {
                const monthly = plans.find((p) => p.tier === t && p.interval === "monthly");
                const yearly = plans.find((p) => p.tier === t && p.interval === "yearly");
                if (!monthly && !yearly) return null;
                const copy = pricing.plans.find((x) => x.name.toLowerCase() === t);
                return (
                  <div key={t} className={`flex flex-col rounded-2xl border p-6 ${copy?.featured ? "border-accent/50 bg-accent/[0.04]" : "border-line bg-white/[0.015]"}`}>
                    <p className="text-lg font-medium">{tierLabels[t]}</p>
                    {copy?.tagline && <p className="mt-1 text-sm text-fg/60">{copy.tagline}</p>}
                    <div className="mt-6 flex flex-1 flex-col justify-end gap-2">
                      {monthly && (
                        <Link href={`/checkout/${monthly.slug}`} className="rounded-full bg-accent px-4 py-2.5 text-center text-sm font-medium text-white transition-colors hover:bg-accent-soft">
                          {inr(monthly.amountPaise)} / month
                        </Link>
                      )}
                      {yearly && (
                        <Link
                          href={`/checkout/${yearly.slug}`}
                          className="rounded-full border border-line px-4 py-2.5 text-center text-sm font-medium text-fg/85 transition-colors hover:bg-white/[0.05] hover:text-fg"
                        >
                          {inr(yearly.amountPaise)} / year{pricing.yearlyBadge ? ` · ${pricing.yearlyBadge}` : ""}
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      <section aria-labelledby="history-h" className="mt-10">
        <h2 id="history-h" className="text-lg font-medium">
          Payment history
        </h2>
        <div className="mt-4 overflow-x-auto rounded-2xl border border-line">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="border-b border-line font-mono text-[11px] uppercase tracking-[0.15em] text-muted">
              <tr>
                <th className="px-5 py-3 font-normal">Date</th>
                <th className="px-5 py-3 font-normal">Plan</th>
                <th className="px-5 py-3 font-normal">Amount</th>
                <th className="px-5 py-3 font-normal">Status</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id} className="border-b border-line last:border-0">
                  <td className="px-5 py-3.5">{dateFmt.format(p.paidAt)}</td>
                  <td className="px-5 py-3.5 text-fg/70">{p.planName ?? "—"}</td>
                  <td className="px-5 py-3.5">{inr(p.amountPaise)}</td>
                  <td className="px-5 py-3.5 capitalize text-fg/70">
                    {p.status === "captured" ? "Paid" : p.status}
                    {p.method ? ` · ${p.method}` : ""}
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
