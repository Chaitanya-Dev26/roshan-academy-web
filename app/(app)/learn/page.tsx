import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/session";
import { getCourse } from "@/lib/course";
import { tierLabels } from "@/lib/course-meta";
import { tierRank } from "@/lib/access-rules";
import { LearnSkeleton, LessonRow, LockIcon, ProgressBar, planSummary } from "@/components/learn/LearnUI";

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
    <div className="mx-auto max-w-[1000px] px-5 py-12 md:px-10 md:py-16">
      <h1 className="text-[clamp(2rem,4vw,3rem)] font-semibold leading-tight tracking-[-0.04em]">
        The <span className="font-serif font-normal italic">course.</span>
      </h1>
      <p className="mt-3 text-fg/60">
        {plan.title}. {lessons.length > 0 && `${done} of ${lessons.length} lessons completed.`}
      </p>

      {modules.length === 0 && (
        <p className="mt-10 rounded-2xl border border-line px-6 py-12 text-center text-sm text-muted">The first lessons are on their way. Check back soon.</p>
      )}

      <div className="mt-10 space-y-6">
        {modules.map((m, mi) => {
          const locked = !access.tier || tierRank(access.tier) < tierRank(m.minTier);
          const mDone = m.lessons.filter((l) => l.completed).length;
          return (
            <section key={m.id} id={m.slug} aria-labelledby={`m-${m.id}`} className="scroll-mt-24 overflow-hidden rounded-2xl border border-line bg-white/[0.015]">
              <div className="px-5 pb-4 pt-5">
                <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">Module {String(mi + 1).padStart(2, "0")}</p>
                <h2 id={`m-${m.id}`} className="mt-2 text-xl font-medium">
                  {m.title}
                  {!m.published && <span className="ml-2 align-middle font-mono text-[10px] uppercase tracking-[0.15em] text-muted">Draft</span>}
                </h2>
                {m.description && <p className="mt-1.5 text-sm leading-relaxed text-fg/60">{m.description}</p>}
                <div className="mt-4 flex items-center gap-4">
                  <div className="flex-1">
                    <ProgressBar value={m.lessons.length ? mDone / m.lessons.length : 0} label={`${m.title} progress`} />
                  </div>
                  <span className="shrink-0 text-xs text-muted">
                    {mDone}/{m.lessons.length}
                  </span>
                </div>
                {locked && user.role !== "admin" && (
                  <p className="mt-4 flex items-center gap-2 text-sm text-fg/60">
                    <LockIcon />
                    Included in the {tierLabels[m.minTier]} plan{m.minTier !== "mentorship" && " and above"}.
                    <Link href="/billing" className="text-accent-soft underline-offset-4 hover:underline">
                      See plans
                    </Link>
                  </p>
                )}
              </div>
              {m.lessons.length > 0 ? (
                <ol className="border-t border-line">
                  {m.lessons.map((l, i) => (
                    <LessonRow key={l.id} lesson={l} index={i} />
                  ))}
                </ol>
              ) : (
                <p className="border-t border-line px-5 py-5 text-sm text-muted">Lessons coming soon.</p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
