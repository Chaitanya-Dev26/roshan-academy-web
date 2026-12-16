import Link from "next/link";
import { Suspense } from "react";
import { and, count, desc, eq, gt, inArray, sum } from "drizzle-orm";
import { db } from "@/db";
import { courseModule, lesson, payment, plan, subscription, user } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import { resolveAccess } from "@/lib/access-rules";
import { inr } from "@/lib/billing";
import { dateFmt, tierLabels, tiers } from "@/lib/course-meta";

export default function AdminOverviewPage() {
  return (
    <Suspense fallback={<OverviewSkeleton />}>
      <Overview />
    </Suspense>
  );
}

function OverviewSkeleton() {
  return (
    <div className="mx-auto max-w-[1400px] px-5 py-12 md:px-10 md:py-16" aria-hidden>
      <div className="h-12 w-72 max-w-full rounded-lg bg-white/[0.05]" />
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-32 rounded-2xl border border-line bg-white/[0.015]" />
        ))}
      </div>
    </div>
  );
}

const DAY = 24 * 60 * 60 * 1000;

async function Overview() {
  // Checked here, next to the data, so it runs on every request and navigation
  await requireAdmin();
  const now = new Date();
  const monthAgo = new Date(now.getTime() - 30 * DAY);
  const weekAgo = new Date(now.getTime() - 7 * DAY);

  const [[total], [newThisWeek], liveSubs, [revenue], recentPayments, recentUsers, [lessonsLive]] = await Promise.all([
    db.select({ n: count() }).from(user),
    db.select({ n: count() }).from(user).where(gt(user.createdAt, weekAgo)),
    // Every row that could still give access; the access rules decide which actually do
    db
      .select({ userId: subscription.userId, tier: subscription.tier, provider: subscription.provider, status: subscription.status, currentEnd: subscription.currentEnd })
      .from(subscription)
      .where(inArray(subscription.status, ["active", "pending", "cancelled", "completed"])),
    db.select({ total: sum(payment.amountPaise) }).from(payment).where(and(eq(payment.status, "captured"), gt(payment.paidAt, monthAgo))),
    db
      .select({ id: payment.id, amountPaise: payment.amountPaise, status: payment.status, paidAt: payment.paidAt, userId: user.id, name: user.name, planName: plan.name })
      .from(payment)
      .innerJoin(user, eq(user.id, payment.userId))
      .leftJoin(subscription, eq(subscription.id, payment.subscriptionId))
      .leftJoin(plan, eq(plan.id, subscription.planId))
      .orderBy(desc(payment.paidAt))
      .limit(8),
    db.select({ id: user.id, name: user.name, email: user.email, verified: user.emailVerified, createdAt: user.createdAt }).from(user).orderBy(desc(user.createdAt)).limit(8),
    db
      .select({ n: count() })
      .from(lesson)
      .innerJoin(courseModule, eq(courseModule.id, lesson.moduleId))
      .where(and(eq(lesson.published, true), eq(courseModule.published, true), eq(lesson.videoStatus, "ready"))),
  ]);

  // Current access per student
  const byUser = new Map<string, typeof liveSubs>();
  for (const s of liveSubs) byUser.set(s.userId, [...(byUser.get(s.userId) ?? []), s]);
  const accesses = [...byUser.values()].map((subs) => resolveAccess(subs, now)).filter((a) => a.tier);
  const paying = accesses.filter((a) => a.provider === "razorpay");
  const given = accesses.filter((a) => a.provider === "manual");

  const stats = [
    { label: "Accounts", value: total.n.toLocaleString("en-IN"), detail: `${newThisWeek.n} new this week` },
    {
      label: "Paying students",
      value: paying.length.toLocaleString("en-IN"),
      detail: tiers.map((t) => `${paying.filter((a) => a.tier === t).length} ${tierLabels[t]}`).join(" · "),
    },
    { label: "Access given", value: given.length.toLocaleString("en-IN"), detail: "Free or manual grants" },
    { label: "Revenue, 30 days", value: inr(Number(revenue.total ?? 0)), detail: `${lessonsLive.n} lesson${lessonsLive.n === 1 ? "" : "s"} live` },
  ];

  return (
    <div className="mx-auto max-w-[1400px] px-5 py-12 md:px-10 md:py-16">
      <h1 className="text-[clamp(2rem,4vw,3rem)] font-semibold tracking-[-0.04em]">
        Admin <span className="font-serif font-normal italic">overview.</span>
      </h1>

      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl border border-line bg-white/[0.015] p-6">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">{s.label}</p>
            <p className="mt-3 text-4xl font-semibold tracking-[-0.03em]">{s.value}</p>
            <p className="mt-2 text-xs text-muted">{s.detail}</p>
          </div>
        ))}
      </div>

      <div className="mt-12 grid gap-8 lg:grid-cols-2">
        <section aria-labelledby="payments-h">
          <h2 id="payments-h" className="text-lg font-medium">
            Recent payments
          </h2>
          <ul className="mt-4 overflow-hidden rounded-2xl border border-line">
            {recentPayments.map((p) => (
              <li key={p.id} className="border-b border-line last:border-0">
                <Link href={`/admin/students/${p.userId}`} className="flex items-center gap-4 px-5 py-3.5 text-sm transition-colors hover:bg-white/[0.03]">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{p.name}</span>
                    <span className="block truncate text-xs text-muted">
                      {p.planName ?? "Plan"} · {dateFmt.format(p.paidAt)}
                    </span>
                  </span>
                  <span className={p.status === "captured" ? "" : "text-muted"}>{inr(p.amountPaise)}</span>
                </Link>
              </li>
            ))}
            {recentPayments.length === 0 && <li className="px-5 py-8 text-center text-sm text-muted">No payments yet. They appear here once Razorpay is connected.</li>}
          </ul>
        </section>

        <section aria-labelledby="signups-h">
          <div className="flex items-baseline justify-between">
            <h2 id="signups-h" className="text-lg font-medium">
              Recent sign-ups
            </h2>
            <Link href="/admin/students" className="text-sm text-accent-soft underline-offset-4 hover:underline">
              All students →
            </Link>
          </div>
          <ul className="mt-4 overflow-hidden rounded-2xl border border-line">
            {recentUsers.map((u) => (
              <li key={u.id} className="border-b border-line last:border-0">
                <Link href={`/admin/students/${u.id}`} className="flex items-center gap-4 px-5 py-3.5 text-sm transition-colors hover:bg-white/[0.03]">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{u.name}</span>
                    <span className="block truncate text-xs text-muted">{u.email}</span>
                  </span>
                  <span className="shrink-0 text-right text-xs text-muted">
                    <span className={`block ${u.verified ? "text-up" : ""}`}>{u.verified ? "Verified" : "Unverified"}</span>
                    {dateFmt.format(u.createdAt)}
                  </span>
                </Link>
              </li>
            ))}
            {recentUsers.length === 0 && <li className="px-5 py-8 text-center text-sm text-muted">No accounts yet.</li>}
          </ul>
        </section>
      </div>
    </div>
  );
}
