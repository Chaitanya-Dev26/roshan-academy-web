import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/session";
import { isLiveSite, razorpayEnabled, razorpayTestMode } from "@/lib/env";
import { subscriberFilters, subscriptionsPage, type SubscriberFilter } from "@/lib/admin";
import { dateFmt, tierLabels, tiers } from "@/lib/course-meta";
import { SubscriptionsTabs } from "@/components/admin/SubscriptionsTabs";
import { Card, Empty, FilterTabs, Notice, Page, Pager, PageSkeleton, Person, Stats, Status, type StatusState } from "@/components/kit/ui";

export const metadata: Metadata = { title: "Subscriptions" };

export default function SubscriptionsPage({ searchParams }: PageProps<"/admin/subscriptions">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Subscriptions searchParams={searchParams} />
    </Suspense>
  );
}

const inr = (paise: number) => `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;
const labels: Record<SubscriberFilter, string> = { active: "Active", ending: "Cancelled", problem: "Payment failed", ended: "Ended" };
const nothing: Record<SubscriberFilter, { title: string; text: string }> = {
  active: { title: "No subscribers yet", text: "Students show up here as soon as they buy a plan." },
  ending: { title: "Nobody has cancelled", text: "Students who cancelled but can still watch until their paid time ends show up here." },
  problem: { title: "No failed payments", text: "If a renewal doesn't go through, the student shows up here." },
  ended: { title: "No ended plans", text: "Plans that are over show up here." },
};
const marks: Record<SubscriberFilter, StatusState> = { active: "on", ending: "half", problem: "alert", ended: "off" };

async function Subscriptions({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const params = await searchParams;
  const filter = subscriberFilters.find((f) => f === params.show) ?? "active";
  const now = new Date();
  const s = await subscriptionsPage({ filter, page: Number.parseInt(String(params.page), 10) || 1, now });
  const href = (show: SubscriberFilter, page = 1) => {
    const p = new URLSearchParams();
    if (show !== "active") p.set("show", show);
    if (page > 1) p.set("page", String(page));
    return `/admin/subscriptions${p.size ? `?${p}` : ""}`;
  };

  const when = (end: Date | null) => {
    if (!end) return "";
    const d = dateFmt.format(end);
    return filter === "active" ? `Renews ${d}` : filter === "ending" ? `Can watch until ${d}` : filter === "problem" ? `Was due ${d}` : `Ended ${d}`;
  };

  return (
    <Page title="Subscriptions" subtitle="Who pays you, what it adds up to, and what needs a look.">
      <SubscriptionsTabs active="subscribers" />
      <div className="space-y-6">
        {!razorpayEnabled && (
          <Notice>
            <span className="font-medium">Payments aren&apos;t connected yet,</span> so students can&apos;t buy a plan. Until then you can let someone in yourself: open them under{" "}
            <Link href="/admin/students" className="font-medium underline underline-offset-4">
              Students
            </Link>{" "}
            and choose “Give access”.
          </Notice>
        )}
        {razorpayEnabled && razorpayTestMode && (
          <Notice>
            <span className="font-medium">Payments are in test mode.</span> No real money moves{isLiveSite && ", and only admins and accounts chosen by your developer can pay"}.
          </Notice>
        )}

        <Stats
          items={[
            { label: "Subscribers", value: s.subscribers.toLocaleString("en-IN"), detail: s.counts.ending ? `${s.counts.ending} of them cancelled` : "Students on a paid plan" },
            { label: "Income per month", value: inr(s.monthly), detail: "Yearly plans count as a twelfth" },
            { label: "Renewing this week", value: s.renewing.n.toLocaleString("en-IN"), detail: s.renewing.n ? `${inr(s.renewing.amount)} expected` : "None in the next 7 days" },
            { label: "Failed payments", value: s.problems.toLocaleString("en-IN"), detail: s.problems ? "Razorpay keeps trying for a few days" : "All payments went through", href: href("problem") },
          ]}
        />

        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          <Card
            id="subs-h"
            title="Subscribers"
            actions={<FilterTabs label="Show" items={subscriberFilters.map((f) => ({ href: href(f), label: labels[f], count: s.counts[f], active: f === filter }))} />}
            flush
          >
            {s.list.length === 0 ? (
              <Empty icon="subscriptions" title={nothing[filter].title}>
                {nothing[filter].text}
              </Empty>
            ) : (
              <>
                <ul className="divide-y divide-line">
                  {s.list.map((r) => (
                    <li key={r.id}>
                      <Link href={`/admin/students/${r.userId}`} className="flex items-center gap-4 px-5 py-3 text-[14px] transition-colors hover:bg-surface-2/60">
                        <Person name={r.name} image={r.image} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{r.name}</span>
                          <span className="block truncate text-[13px] text-muted">{r.email}</span>
                        </span>
                        <span className="hidden w-40 sm:block">
                          <Status state={marks[filter]}>{tierLabels[r.tier]}</Status>
                          <span className="block text-[13px] text-muted">
                            {r.amountPaise ? inr(r.amountPaise) : "Plan"} {r.interval === "yearly" ? "a year" : "a month"}
                          </span>
                        </span>
                        <span className="w-[92px] shrink-0 text-right text-[13px] text-muted sm:w-44">{when(r.currentEnd)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <Pager page={s.page} pages={s.pages} href={(p) => href(filter, p)} />
              </>
            )}
          </Card>

          <Card id="plans-h" title="Your plans" description="What students can buy. Prices are kept in Razorpay, so ask your developer to change them." flush>
            {s.plans.length === 0 ? (
              <Empty title="No plans yet">Your developer adds the plans and prices.</Empty>
            ) : (
              <ul className="divide-y divide-line">
                {tiers.map((t) => {
                  const own = s.plans.filter((p) => p.tier === t);
                  if (!own.length) return null;
                  const n = own.reduce((sum, p) => sum + p.subscribers, 0);
                  const price = (interval: "monthly" | "yearly") => own.find((p) => p.interval === interval);
                  const [m, y] = [price("monthly"), price("yearly")];
                  return (
                    <li key={t} className="flex items-baseline justify-between gap-4 px-5 py-3.5 text-[14px]">
                      <span>
                        <span className="block font-medium">{tierLabels[t]}</span>
                        <span className="mt-0.5 block text-[13px] text-muted">{[m && `${inr(m.amountPaise)} a month`, y && `${inr(y.amountPaise)} a year`].filter(Boolean).join(" · ")}</span>
                      </span>
                      <span className="shrink-0 text-[13px] text-muted">
                        {n} {n === 1 ? "subscriber" : "subscribers"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </Page>
  );
}
