import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/session";
import { getCourse } from "@/lib/course";
import { tierLabels } from "@/lib/course-meta";
import { tierRank } from "@/lib/access-rules";
import { LearnSkeleton, LessonRow, LockIcon, ProgressBar, lessonNumber, planSummary } from "@/components/learn/LearnUI";
import { PageHeader, pageClass } from "@/components/admin/AdminUI";
import { textLink } from "@/components/ui/styles";

export const metadata: Metadata = { title: "Course" };

export default function CoursePage() {
  return (
    <Suspense fallback={<LearnSkeleton />}>
      <CourseOutline />
    </Suspense>
  );
}

async function CourseOutline() {
  const user = await requireUser("/learn");
  const { access, modules, lessons } = await getCourse(user.id, user.role === "admin");
  const plan = planSummary(access);
  const done = lessons.filter((l) => l.completed).length;

  return (
    <div className={pageClass}>
      <PageHeader title="Course" subtitle={`${plan.title}${lessons.length > 0 ? ` · ${done} of ${lessons.length} lessons completed` : ""}`} />

      {modules.length === 0 && <p className="mt-8 rounded-lg border border-line bg-surface px-6 py-12 text-center text-sm text-muted">The first lessons are on their way. Check back soon.</p>}

      <div className="mt-8 space-y-5">
        {modules.map((m, mi) => {
          const locked = !access.tier || tierRank(access.tier) < tierRank(m.minTier);
          const mDone = m.lessons.filter((l) => l.completed).length;
          return (
            <section key={m.id} id={m.slug} aria-labelledby={`m-${m.id}`} className="scroll-mt-20 overflow-hidden rounded-lg border border-line bg-surface">
              <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] text-muted">
                    Module {mi + 1}
                    {!m.published && " · Draft"}
                  </p>
                  <h2 id={`m-${m.id}`} className="mt-1 text-base font-medium">
                    {m.title}
                  </h2>
                  {m.description && <p className="mt-1 max-w-2xl text-sm leading-relaxed text-fg/60">{m.description}</p>}
                </div>
                <div className="flex w-full items-center gap-3 sm:w-48">
                  <div className="flex-1">
                    <ProgressBar value={m.lessons.length ? mDone / m.lessons.length : 0} label={`${m.title} progress`} />
                  </div>
                  <span className="font-mono text-xs tabular-nums text-muted">
                    {mDone}/{m.lessons.length}
                  </span>
                </div>
              </div>
              {locked && user.role !== "admin" && (
                <p className="flex flex-wrap items-center gap-2 border-t border-line px-5 py-2.5 text-[13px] text-fg/60">
                  <LockIcon />
                  Included in the {tierLabels[m.minTier]} plan{m.minTier !== "mentorship" && " and above"}.
                  <Link href="/billing" className={textLink}>
                    See plans
                  </Link>
                </p>
              )}
              {m.lessons.length > 0 ? (
                <ol className="divide-y divide-line border-t border-line">
                  {m.lessons.map((l, i) => (
                    <LessonRow key={l.id} lesson={l} number={lessonNumber(mi, i)} />
                  ))}
                </ol>
              ) : (
                <p className="border-t border-line px-5 py-4 text-sm text-muted">Lessons coming soon.</p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
