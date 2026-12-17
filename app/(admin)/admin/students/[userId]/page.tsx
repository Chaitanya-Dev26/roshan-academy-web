import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { lessonProgress, subscription, user } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import { isLive, resolveAccess } from "@/lib/access-rules";
import { tierLabels } from "@/lib/course-meta";
import { AdminPage, Card, EmptyRow, List, PageSkeleton, SectionTitle, StatusDot } from "@/components/admin/AdminUI";
import { AccessBadge } from "@/components/admin/AccessBadge";
import { ActionButton } from "@/components/admin/ContentForms";
import { GrantForm } from "@/components/admin/GrantForm";
import { dateFmt, planSummary } from "@/components/learn/LearnUI";
import { grantAccess, revokeGrant } from "../actions";

export const metadata: Metadata = { title: "Student" };

export default function StudentPage({ params }: PageProps<"/admin/students/[userId]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Student params={params} />
    </Suspense>
  );
}

async function Student({ params }: { params: Promise<{ userId: string }> }) {
  await requireAdmin();
  const { userId } = await params;
  if (userId.length > 100) notFound();

  const [u] = await db.select().from(user).where(eq(user.id, userId)).limit(1);
  if (!u) notFound();
  const [subs, progress] = await Promise.all([
    db.select().from(subscription).where(eq(subscription.userId, u.id)).orderBy(desc(subscription.createdAt)),
    db.select({ completedAt: lessonProgress.completedAt }).from(lessonProgress).where(eq(lessonProgress.userId, u.id)),
  ]);
  const now = new Date();
  const access = resolveAccess(subs, now);
  const plan = planSummary(access);
  const hasGrant = subs.some((s) => s.provider === "manual" && isLive(s, now));

  return (
    <AdminPage title={u.name} eyebrow="Student" back={{ href: "/admin/students", label: "All students" }} subtitle={u.email}>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <Card title="Access now">
            <div className="flex flex-wrap items-center gap-3">
              <AccessBadge access={access} />
              <span className="text-sm text-fg/70">{access.tier ? plan.detail : "No plan. They can watch free-preview lessons only."}</span>
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-5 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-[13px] text-muted">Joined</dt>
                <dd className="mt-1">{dateFmt.format(u.createdAt)}</dd>
              </div>
              <div>
                <dt className="text-[13px] text-muted">Email</dt>
                <dd className="mt-1">{u.emailVerified ? "Verified" : "Not verified"}</dd>
              </div>
              <div>
                <dt className="text-[13px] text-muted">Lessons completed</dt>
                <dd className="mt-1">{progress.filter((p) => p.completedAt).length}</dd>
              </div>
            </dl>
          </Card>

          <section aria-labelledby="history-h">
            <SectionTitle id="history-h" count={subs.length}>
              History
            </SectionTitle>
            <List>
              {subs.map((s) => {
                const live = isLive(s, now);
                return (
                  <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 text-sm">
                    <span className="min-w-0 flex-1 basis-full sm:basis-0">
                      <span className="block font-medium">
                        {tierLabels[s.tier]} · {s.provider === "manual" ? "Given by admin" : "Razorpay"}
                      </span>
                      <span className="mt-0.5 block text-[13px] text-fg/55">
                        {s.currentStart ? dateFmt.format(s.currentStart) : dateFmt.format(s.createdAt)} → {s.currentEnd ? dateFmt.format(s.currentEnd) : "no end date"}
                        {s.note ? ` · ${s.note}` : ""}
                      </span>
                    </span>
                    <StatusDot tone={live ? "up" : "muted"}>
                      <span className="capitalize">{live ? "Active" : s.status}</span>
                    </StatusDot>
                    {live && s.provider === "manual" && (
                      <ActionButton action={revokeGrant.bind(null, s.id)} variant="danger" confirm={`Remove ${u.name}'s ${tierLabels[s.tier]} access now?`}>
                        Remove access
                      </ActionButton>
                    )}
                  </li>
                );
              })}
              {subs.length === 0 && <EmptyRow>No plans yet.</EmptyRow>}
            </List>
          </section>
        </div>

        <Card title="Give access">
          <GrantForm action={grantAccess.bind(null, u.id)} hasGrant={hasGrant} />
        </Card>
      </div>
    </AdminPage>
  );
}
