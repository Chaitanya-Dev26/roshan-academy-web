import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { plan, subscription, user } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import { isLive, resolveAccess } from "@/lib/access-rules";
import { paymentList, problemsPage, studentProgress } from "@/lib/admin";
import { subState, type SubState } from "@/lib/subscribers";
import { dateFmt, tierLabels } from "@/lib/course-meta";
import { planSummary } from "@/lib/plan-summary";
import { timeAgo } from "@/lib/weeks";
import { GrantForm } from "@/components/admin/GrantForm";
import { PaymentRow } from "@/components/admin/PaymentRow";
import { ProblemList } from "@/components/admin/ProblemList";
import { ActionButton } from "@/components/kit/Modal";
import { Card, Empty, Meter, Page, PageSkeleton, Person, Status, StatusMark, Tag, type StatusState } from "@/components/kit/ui";
import { grantAccess, revokeGrant } from "../actions";

export const metadata: Metadata = { title: "Student" };

export default function StudentPage({ params }: PageProps<"/admin/students/[userId]">) {
  return (
    <Suspense fallback={<PageSkeleton aside />}>
      <Student params={params} />
    </Suspense>
  );
}

const states: Record<SubState, { state: StatusState; label: string }> = {
  active: { state: "on", label: "Active" },
  ending: { state: "half", label: "Cancelled, still running" },
  problem: { state: "alert", label: "Payment failed" },
  ended: { state: "off", label: "Ended" },
  unpaid: { state: "off", label: "Never paid" },
};

async function Student({ params }: { params: Promise<{ userId: string }> }) {
  await requireAdmin();
  const { userId } = await params;
  if (userId.length > 100) notFound();

  const [[u], subs, progress, payments, open, info] = await Promise.all([
    db.select().from(user).where(eq(user.id, userId)).limit(1),
    db.select({ s: subscription, planName: plan.name }).from(subscription).leftJoin(plan, eq(plan.id, subscription.planId)).where(eq(subscription.userId, userId)).orderBy(desc(subscription.createdAt)),
    studentProgress(userId),
    paymentList({ page: 1, userId, perPage: 12 }),
    problemsPage({ show: "open", page: 1, userId }),
    problemsPage({ show: "info", page: 1, userId }),
  ]);
  if (!u) notFound();
  const now = new Date();
  const access = resolveAccess(
    subs.map((r) => r.s),
    now,
  );
  const summary = planSummary(access);
  const grant = subs.find((r) => r.s.provider === "manual" && isLive(r.s, now))?.s;
  const total = progress.modules.reduce((n, m) => n + m.lessons, 0);
  const done = progress.modules.reduce((n, m) => n + m.done, 0);
  const isAdmin = u.role === "admin";

  return (
    <Page title={u.name} back={{ href: "/admin/students", label: "Students" }} subtitle={u.email} status={isAdmin && <Tag>Admin</Tag>}>
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          {open.list.length + info.list.length > 0 && (
            <Card id="problems-h" title="Problems" flush>
              <ProblemList list={[...open.list, ...info.list]} now={now} />
            </Card>
          )}
          <Card>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
              <Person name={u.name} image={u.image} className="size-14 text-[17px]" />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-[17px] font-semibold">
                  <StatusMark state={access.tier ? (access.provider === "manual" ? "half" : "on") : "off"} />
                  {access.tier ? summary.title : "No plan"}
                </p>
                <p className="mt-0.5 text-[14px] text-muted">{isAdmin ? "Admins can open everything." : access.tier ? summary.detail : "They can only watch free previews."}</p>
              </div>
              {grant && (
                <ActionButton
                  action={revokeGrant.bind(null, grant.id)}
                  confirm={{ title: `Remove ${u.name}'s free access?`, body: "It stops straight away. Their progress and notes are kept, and a plan they pay for isn't affected.", label: "Remove access", cancel: "Keep it" }}
                >
                  Remove access
                </ActionButton>
              )}
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-5 border-t border-line pt-5 text-[14px] sm:grid-cols-4">
              {[
                ["Joined", dateFmt.format(u.createdAt)],
                ["Email", u.emailVerified ? "Confirmed" : "Not confirmed yet"],
                ["Videos finished", `${done} of ${total}`],
                ["Last watched", progress.recent[0] ? timeAgo(progress.recent[0].at, now) : "Not yet"],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[13px] text-muted">{k}</dt>
                  <dd className="mt-1 font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>

          <Card id="progress-h" title="Progress" flush>
            {progress.modules.length === 0 ? (
              <Empty icon="course" title="No live videos yet">
                Publish a module and progress shows up here.
              </Empty>
            ) : (
              <ul className="divide-y divide-line">
                {progress.modules.map((m) => (
                  <li key={m.id} className="flex items-center gap-4 px-5 py-3 text-[14px]">
                    <span className="min-w-0 flex-1 truncate font-medium">{m.title}</span>
                    <Meter value={m.done / m.lessons} label={`${m.title}: ${m.done} of ${m.lessons} finished`} className="h-1.5 w-24 sm:w-40" />
                    <span className="w-12 text-right text-[13px] text-muted">
                      {m.done}/{m.lessons}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {progress.recent.length > 0 && (
            <Card id="recent-h" title="Watched last" flush>
              <ul className="divide-y divide-line">
                {progress.recent.map((l) => (
                  <li key={l.id} className="flex items-center gap-4 px-5 py-3 text-[14px]">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{l.title}</span>
                      <span className="block truncate text-[13px] text-muted">{l.moduleTitle}</span>
                    </span>
                    <Status state={l.completedAt ? "on" : "half"}>{l.completedAt ? "Finished" : l.durationSec ? `${Math.min(99, Math.round((l.positionSec / l.durationSec) * 100))}% watched` : "Started"}</Status>
                    <span className="hidden w-28 text-right text-[13px] text-muted sm:block">{timeAgo(l.at, now)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card id="plans-h" title="Plans and access" flush>
            {subs.length === 0 ? (
              <Empty icon="subscriptions" title="Nothing yet">
                Plans they buy and access you give are listed here.
              </Empty>
            ) : (
              <ul className="divide-y divide-line">
                {subs.map(({ s, planName }) => {
                  const state = subState(s, now);
                  const st = states[state];
                  return (
                    <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-[14px]">
                      <span className="min-w-0 flex-1 basis-60">
                        <span className="block font-medium">{s.provider === "manual" ? `${tierLabels[s.tier]}, given by you` : (planName ?? tierLabels[s.tier])}</span>
                        <span className="mt-0.5 block text-[13px] text-muted">
                          {state === "unpaid" ? `Opened the payment page on ${dateFmt.format(s.createdAt)}` : `${dateFmt.format(s.currentStart ?? s.createdAt)} to ${s.currentEnd ? dateFmt.format(s.currentEnd) : "no end date"}`}
                          {s.note ? ` · ${s.note}` : ""}
                        </span>
                      </span>
                      <Status state={st.state}>{st.label}</Status>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          {payments.total > 0 && (
            <Card id="payments-h" title="Payments" description={payments.total > payments.rows.length ? `The latest ${payments.rows.length} of ${payments.total}` : undefined} flush>
              <ul className="divide-y divide-line">
                {payments.rows.map((p) => (
                  <PaymentRow key={p.id} payment={p} />
                ))}
              </ul>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          {!isAdmin && (
            <Card id="give-h" title="Give access" description="Let them watch without paying, for example a friend or a scholarship.">
              <GrantForm action={grantAccess.bind(null, u.id)} hasGrant={Boolean(grant)} />
            </Card>
          )}
          <p className="px-1 text-[13px] leading-relaxed text-muted">
            To cancel a plan they pay for, they can use Billing in their own account, or you can do it in Razorpay. <Link href="/admin/subscriptions" className="font-medium text-fg underline decoration-line-strong underline-offset-4 hover:decoration-fg">See subscriptions</Link>
          </p>
        </div>
      </div>
    </Page>
  );
}
