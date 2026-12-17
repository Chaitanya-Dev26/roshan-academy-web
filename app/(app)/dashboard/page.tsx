import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/session";
import { getCourse } from "@/lib/course";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { announcement } from "@/db/schema";
import { dateFmt, formatDuration } from "@/lib/course-meta";
import { lessonNumber, ProgressBar, planSummary } from "@/components/learn/LearnUI";
import { Card, PageHeader, pageClass } from "@/components/admin/AdminUI";
import { buttonClass, textLink } from "@/components/ui/styles";

export const metadata: Metadata = { title: "Dashboard" };

function DashboardSkeleton() {
  return (
    <div aria-hidden>
      <div className="border-b border-line pb-6">
        <div className="h-7 w-64 max-w-full rounded-md bg-surface-2" />
        <div className="mt-3 h-4 w-48 rounded bg-surface" />
      </div>
      <div className="mt-8 h-36 rounded-lg border border-line bg-surface" />
      <div className="mt-6 h-64 rounded-lg border border-line bg-surface" />
    </div>
  );
}

export default function DashboardPage() {
  return (
    <div className={pageClass}>
      <Suspense fallback={<DashboardSkeleton />}>
        <Dashboard />
      </Suspense>
    </div>
  );
}

async function Dashboard() {
  const user = await requireUser("/dashboard");
  const [{ access, modules, lessons }, news] = await Promise.all([
    getCourse(user.id, user.role === "admin"),
    db.select().from(announcement).orderBy(desc(announcement.createdAt)).limit(3),
  ]);
  const first = user.name.split(/\s+/)[0] || user.name;
  const plan = planSummary(access);

  const watchable = lessons.filter((l) => l.access === "watch");
  // Most recently watched unfinished lesson, otherwise the first one not done yet
  const resume =
    watchable.filter((l) => !l.completed && l.watchedAt && l.positionSec > 0).sort((a, b) => b.watchedAt!.getTime() - a.watchedAt!.getTime())[0] ??
    watchable.find((l) => !l.completed);
  const done = lessons.filter((l) => l.completed).length;

  const moduleIndex = resume ? modules.findIndex((m) => m.id === resume.moduleId) : -1;
  const resumeNumber = resume && moduleIndex >= 0 ? lessonNumber(moduleIndex, modules[moduleIndex]!.lessons.findIndex((l) => l.id === resume.id)) : null;
  const started = resume ? resume.positionSec > 0 && !!resume.durationSec : false;

  return (
    <>
      <PageHeader
        title={`Welcome back, ${first}`}
        subtitle={
          <>
            {plan.title} · {access.tier ? plan.detail : "Free-preview lessons only."}{" "}
            {!access.tier && (
              <Link href="/billing" className={textLink}>
                See plans
              </Link>
            )}
          </>
        }
      />

      {/* One clear next step */}
      <section aria-labelledby="resume-h" className="mt-8 rounded-lg border border-line bg-surface p-5 md:p-6">
        <p className="text-[13px] text-muted">{resume ? (started ? "Continue where you left off" : "Up next") : "Your course"}</p>
        {resume ? (
          <div className="mt-3 flex flex-wrap items-end justify-between gap-5">
            <div className="min-w-0 flex-1">
              <h2 id="resume-h" className="text-lg font-medium">
                {resumeNumber && <span className="mr-2.5 font-mono text-sm font-normal tabular-nums text-muted">{resumeNumber}</span>}
                {resume.title}
              </h2>
              <p className="mt-1 text-sm text-fg/60">
                {resume.moduleTitle}
                {started ? ` · ${formatDuration(resume.durationSec! - resume.positionSec)} left` : resume.durationSec ? ` · ${formatDuration(resume.durationSec)}` : ""}
              </p>
              {started && (
                <div className="mt-4 max-w-md">
                  <ProgressBar value={resume.positionSec / resume.durationSec!} label="Lesson progress" />
                </div>
              )}
            </div>
            <Link href={resume.href} className={buttonClass("primary", "lg")}>
              {started ? "Resume" : "Start lesson"}
            </Link>
          </div>
        ) : (
          <>
            <h2 id="resume-h" className="mt-3 text-lg font-medium">
              {lessons.length ? "All caught up" : "Nothing yet"}
            </h2>
            <p className="mt-1 text-sm text-fg/60">
              {lessons.length ? "You've finished every lesson you have access to." : "Lessons you start will show up here so you can pick up where you left off."}
            </p>
          </>
        )}
      </section>

      {news.length > 0 && (
        <div className="mt-6">
          <Card title="Announcements" flush>
            <ul className="divide-y divide-line">
              {news.map((a) => (
                <li key={a.id} className="px-5 py-3.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <p className="text-sm font-medium">{a.title}</p>
                    <time dateTime={a.createdAt.toISOString()} className="text-xs text-muted">
                      {dateFmt.format(a.createdAt)}
                    </time>
                  </div>
                  {a.body && <p className="mt-1 whitespace-pre-line text-[13px] leading-relaxed text-fg/65">{a.body}</p>}
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}

      <div className="mt-6">
        <Card
          title="Progress"
          description={`${done} of ${lessons.length} lessons completed`}
          actions={
            <Link href="/learn" className={buttonClass("ghost", "sm")}>
              Open course
            </Link>
          }
          flush
        >
          {modules.length ? (
            <ol className="divide-y divide-line">
              {modules.map((m, i) => {
                const d = m.lessons.filter((l) => l.completed).length;
                return (
                  <li key={m.id}>
                    <Link href={`/learn#${m.slug}`} className="grid grid-cols-[1.25rem_1fr_auto] items-center gap-x-4 gap-y-2 px-5 py-3.5 transition-colors hover:bg-surface-2/60 sm:grid-cols-[1.25rem_1fr_10rem_3rem]">
                      <span className="font-mono text-xs tabular-nums text-muted">{i + 1}</span>
                      <span className="truncate text-sm">{m.title}</span>
                      <span className="col-span-2 col-start-2 row-start-2 sm:col-span-1 sm:col-start-3 sm:row-start-1">
                        <ProgressBar value={m.lessons.length ? d / m.lessons.length : 0} label={`${m.title} progress`} />
                      </span>
                      <span className="text-right font-mono text-xs tabular-nums text-muted sm:col-start-4">
                        {d}/{m.lessons.length}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="px-5 py-8 text-center text-sm text-muted">The first lessons are on their way. Check back soon.</p>
          )}
        </Card>
      </div>
    </>
  );
}
