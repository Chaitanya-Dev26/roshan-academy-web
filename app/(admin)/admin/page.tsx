import Link from "next/link";
import { Suspense } from "react";
import { and, count, desc, eq, gt, inArray, sum } from "drizzle-orm";
import { db } from "@/db";
import { courseModule, lesson, payment, plan, subscription, user } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import { resolveAccess } from "@/lib/access-rules";
import { inr } from "@/lib/billing";
import { dateFmt, tierLabels, tiers } from "@/lib/course-meta";
import { Card, EmptyRow, PageHeader, pageClass, StatusDot } from "@/components/admin/AdminUI";
import { buttonClass } from "@/components/ui/styles";

export default function AdminOverviewPage() {
  return (
    <Suspense fallback={<OverviewSkeleton />}>
      <Overview />
    </Suspense>
  );
}

function OverviewSkeleton() {
  return (
    <div className={pageClass} aria-hidden>
      <div className="border-b border-line pb-6">
        <div className="h-7 w-40 rounded-md bg-surface-2" />
      </div>
      <div className="mt-8 h-28 rounded-lg border border-line bg-surface" />
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="h-72 rounded-lg border border-line bg-surface" />
        <div className="h-72 rounded-lg border border-line bg-surface" />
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

  const row = "flex items-center gap-4 px-5 py-3 text-sm transition-colors hover:bg-surface-2/60";

  return (
    <div className={pageClass}>
      <PageHeader title="Overview" subtitle="Accounts, plans and payments at a glance." />

      {/* One strip of numbers, not separate cards */}
      {/* gap-px over a line-coloured background draws the dividers at every breakpoint */}
      <dl className="mt-8 grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="bg-surface px-5 py-4">
            <dt className="text-[13px] text-muted">{s.label}</dt>
            <dd className="mt-1.5 font-mono text-2xl font-medium tabular-nums tracking-tight">{s.value}</dd>
            <dd className="mt-1 text-xs text-muted">{s.detail}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Recent payments" flush>
          <ul className="divide-y divide-line">
            {recentPayments.map((p) => (
              <li key={p.id}>
                <Link href={`/admin/students/${p.userId}`} className={row}>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{p.name}</span>
                    <span className="block truncate text-xs text-muted">
                      {p.planName ?? "Plan"} · {dateFmt.format(p.paidAt)}
                    </span>
                  </span>
                  <span className={`font-mono tabular-nums ${p.status === "captured" ? "" : "text-muted"}`}>{inr(p.amountPaise)}</span>
                </Link>
              </li>
            ))}
            {recentPayments.length === 0 && <EmptyRow>No payments yet. They appear here once Razorpay is connected.</EmptyRow>}
          </ul>
        </Card>

        <Card
          title="Recent sign-ups"
          actions={
            <Link href="/admin/students" className={buttonClass("ghost", "sm")}>
              All students
            </Link>
          }
          flush
        >
          <ul className="divide-y divide-line">
            {recentUsers.map((u) => (
              <li key={u.id}>
                <Link href={`/admin/students/${u.id}`} className={row}>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{u.name}</span>
                    <span className="block truncate text-xs text-muted">{u.email}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1 text-xs text-muted">
                    <StatusDot tone={u.verified ? "up" : "muted"}>{u.verified ? "Verified" : "Unverified"}</StatusDot>
                    {dateFmt.format(u.createdAt)}
                  </span>
                </Link>
              </li>
            ))}
            {recentUsers.length === 0 && <EmptyRow>No accounts yet.</EmptyRow>}
          </ul>
        </Card>
      </div>
    </div>
  );
}
