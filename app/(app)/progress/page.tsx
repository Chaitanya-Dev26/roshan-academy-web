import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/session";
import { getCourse } from "@/lib/course";
import { formatDuration } from "@/lib/course-meta";
import { minutes, recentNotes, watchedSeconds, weeklyActivity } from "@/lib/dashboard";
import { DEMO, demoCourse, demoNotes } from "@/lib/dashboard-demo";
import { WeeklyChart, appear, card } from "@/components/dashboard/DashboardUI";

export const metadata: Metadata = { title: "My progress" };

const NOTES = 30;

export default function ProgressPage() {
  return (
    <div className="mx-auto w-full max-w-[1320px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <Suspense fallback={<ProgressSkeleton />}>
        <Progress />
      </Suspense>
    </div>
  );
}

function ProgressSkeleton() {
  return (
    <div aria-hidden className="animate-pulse">
      <div className="h-9 w-52 rounded-lg bg-surface-2" />
      <div className={`${card} mt-6 h-24`} />
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className={`${card} h-72`} />
        <div className={`${card} h-72`} />
      </div>
    </div>
  );
}

async function Progress() {
  const user = await requireUser("/progress");
  const [real, realNotes] = await Promise.all([getCourse(user.id, user.role === "admin"), recentNotes(user.id, NOTES)]);
  const now = new Date();
  // MOCK DATA while previewing the design (see lib/dashboard-demo.ts)
  const { lessons } = DEMO ? demoCourse(now) : real;
  const notes = DEMO ? demoNotes() : realNotes;

  const done = lessons.filter((l) => l.completed).length;
  const weeks = weeklyActivity(lessons, now);
  const stats = [
    { label: "Course done", value: `${lessons.length ? Math.round((done / lessons.length) * 100) : 0}%` },
    { label: "Lessons finished", value: String(done), of: lessons.length },
    { label: "Time watched", value: minutes(watchedSeconds(lessons)) },
  ];
  const heading = "text-[15px] font-semibold leading-tight";

  return (
    <>
      <h1 {...appear(0)} className="dash-in v2-display text-[24px] font-semibold leading-tight sm:text-[26px]">
        My progress
      </h1>

      <dl {...appear(1)} className={`dash-in ${card} mt-6 grid grid-cols-1 divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0`}>
        {stats.map((s) => (
          <div key={s.label} className="flex items-baseline justify-between gap-4 px-5 py-4 sm:block sm:px-6 sm:py-5">
            <dt className="text-[13px] text-muted">{s.label}</dt>
            <dd className="v2-display text-[22px] font-semibold sm:mt-1 sm:text-[26px]">
              {s.value}
              {s.of !== undefined && <span className="ml-1.5 text-[15px] font-normal tracking-normal text-muted">of {s.of}</span>}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <section {...appear(2)} aria-labelledby="weeks-h" className={`dash-in ${card} p-5 sm:p-6`}>
          <h2 id="weeks-h" className={heading}>
            Lessons finished
          </h2>
          <p className="mt-1 text-[13px] text-muted">Last 6 weeks</p>
          <div className="relative mt-9">
            <WeeklyChart weeks={weeks} />
            {weeks.every((w) => w.count === 0) && <p className="absolute inset-x-0 top-8 text-center text-[13px] text-muted">Finish a lesson and your weeks fill in here.</p>}
          </div>
        </section>

        <section {...appear(3)} aria-labelledby="notes-h" className={`dash-in ${card} overflow-hidden`}>
          <h2 id="notes-h" className={`${heading} px-5 pb-4 pt-5 sm:px-6 sm:pt-6`}>
            My notes
          </h2>
          {notes.length > 0 ? (
            <ul className="divide-y divide-line border-t border-line">
              {notes.map((n) => (
                <li key={n.id}>
                  <Link href={`/learn/${n.moduleSlug}/${n.lessonSlug}`} className="block px-5 py-4 transition-colors hover:bg-surface-2/60 sm:px-6">
                    <span className="flex items-center gap-2 text-[13px] text-muted">
                      <span className="truncate">{n.lessonTitle}</span>
                      {n.positionSec != null && <span className="shrink-0 rounded bg-accent/[0.08] px-1.5 font-medium text-accent">{formatDuration(n.positionSec)}</span>}
                    </span>
                    <span className="mt-1 line-clamp-3 text-[14px] leading-relaxed text-fg/85">{n.body}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="border-t border-line px-5 py-8 text-[14px] text-muted sm:px-6">Notes you write while watching a lesson show up here.</p>
          )}
          {notes.length === NOTES && <p className="border-t border-line px-5 py-3 text-[13px] text-muted sm:px-6">Showing your newest {NOTES}. Older notes are on their lesson pages.</p>}
        </section>
      </div>
    </>
  );
}
