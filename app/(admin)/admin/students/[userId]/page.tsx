import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { lessonProgress, subscription, user } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import { isLive, resolveAccess } from "@/lib/access-rules";
import { tierLabels } from "@/lib/course-meta";
import { AdminPage, Card, PageSkeleton } from "@/components/admin/AdminUI";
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
      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-8">
          <Card title="Access now">
            <div className="flex flex-wrap items-center gap-3">
              <AccessBadge access={access} />
              <span className="text-sm text-fg/70">{access.tier ? plan.detail : "No plan. They can watch free-preview lessons only."}</span>
            </div>
            <dl className="mt-6 grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-muted">Joined</dt>
                <dd className="mt-1">{dateFmt.format(u.createdAt)}</dd>
              </div>
              <div>
                <dt className="text-muted">Email</dt>
                <dd className="mt-1">{u.emailVerified ? "Verified" : "Not verified"}</dd>
              </div>
              <div>
                <dt className="text-muted">Lessons completed</dt>
                <dd className="mt-1">{progress.filter((p) => p.completedAt).length}</dd>
              </div>
            </dl>
          </Card>

          <section aria-labelledby="history-h">
            <h2 id="history-h" className="text-lg font-medium">
              History <span className="text-muted">({subs.length})</span>
            </h2>
            <ul className="mt-4 overflow-hidden rounded-2xl border border-line">
              {subs.map((s) => {
                const live = isLive(s, now);
                return (
                  <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-5 py-4 text-sm last:border-0">
                    <span className="min-w-0 flex-1 basis-full sm:basis-0">
                      <span className="block font-medium">
                        {tierLabels[s.tier]} · {s.provider === "manual" ? "Given by admin" : "Razorpay"}
                      </span>
                      <span className="block text-fg/60">
                        {s.currentStart ? dateFmt.format(s.currentStart) : dateFmt.format(s.createdAt)} → {s.currentEnd ? dateFmt.format(s.currentEnd) : "no end date"}
                        {s.note ? ` · ${s.note}` : ""}
                      </span>
                    </span>
                    <span className={`font-mono text-[10px] uppercase tracking-[0.15em] ${live ? "text-up" : "text-muted"}`}>{live ? "Active" : s.status}</span>
                    {live && s.provider === "manual" && (
                      <ActionButton action={revokeGrant.bind(null, s.id)} variant="danger" confirm={`Remove ${u.name}'s ${tierLabels[s.tier]} access now?`}>
                        Remove access
                      </ActionButton>
                    )}
                  </li>
                );
              })}
              {subs.length === 0 && <li className="px-5 py-8 text-center text-sm text-muted">No plans yet.</li>}
            </ul>
          </section>
        </div>

        <Card title="Give access">
          <GrantForm action={grantAccess.bind(null, u.id)} hasGrant={hasGrant} />
        </Card>
      </div>
    </AdminPage>
  );
}
