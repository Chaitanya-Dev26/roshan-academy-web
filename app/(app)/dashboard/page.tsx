import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { announcement } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { getCourse } from "@/lib/course";
import { dateFmt, tierLabels } from "@/lib/course-meta";
import { mentor } from "@/lib/content";
import { minutes, weekDays, weeklyActivity } from "@/lib/dashboard";
import { lessonNumber } from "@/components/learn/LearnUI";
import { DEMO, demoAnnouncements, demoCourse } from "@/lib/dashboard-demo";
import { ArrowRight, PlayIcon, appear, card } from "@/components/dashboard/DashboardUI";
import { CoursePath, UpNext, WeekCard } from "@/components/dashboard/HomeUI";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <div className="mx-auto w-full max-w-[1320px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <Suspense fallback={<DashboardSkeleton />}>
        <Dashboard />
      </Suspense>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div aria-hidden className="animate-pulse">
      <div className="h-9 w-64 rounded-lg bg-surface-2" />
      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          <div className="h-[150px] rounded-2xl bg-[#0b1230]/90" />
          <div className={`${card} h-44`} />
          <div className={`${card} h-64`} />
        </div>
        <div className="space-y-6">
          <div className={`${card} h-48`} />
          <div className={`${card} h-44`} />
        </div>
      </div>
    </div>
  );
}

async function Dashboard() {
  const user = await requireUser("/dashboard");
  const [real, [realLatest]] = await Promise.all([
    getCourse(user.id, user.role === "admin"),
    db.select().from(announcement).orderBy(desc(announcement.createdAt)).limit(1),
  ]);

  const now = new Date();
  const first = user.name.split(/\s+/)[0] || user.name;
  // MOCK DATA while previewing the design (see lib/dashboard-demo.ts)
  const { modules, lessons } = DEMO ? demoCourse(now) : real;
  const latest = DEMO ? demoAnnouncements(now)[0] : realLatest;

  // Lesson numbers ("2.3") by id
  const numbers = new Map<string, string>();
  modules.forEach((m, mi) => m.lessons.forEach((l, li) => numbers.set(l.id, lessonNumber(mi, li))));

  const watchable = lessons.filter((l) => l.access === "watch");
  const inProgress = watchable.filter((l) => !l.completed && l.positionSec > 0 && l.watchedAt).sort((a, b) => b.watchedAt!.getTime() - a.watchedAt!.getTime());
  // The lesson to resume: the last one watched and not finished, otherwise the first one not done yet
  const resume = inProgress[0] ?? watchable.find((l) => !l.completed);
  const started = !!resume && resume.positionSec > 0 && !!resume.durationSec;
  const watchedPct = started ? Math.round((resume.positionSec / resume.durationSec!) * 100) : 0;

  // Under the hero: other lessons in progress, then the next ones in order
  const after = resume ? lessons.slice(lessons.indexOf(resume) + 1) : lessons;
  const upNext = [...inProgress.filter((l) => l !== resume), ...after.filter((l) => !l.completed && !inProgress.includes(l))].slice(0, 3).map((l) => {
    const pct = l.durationSec && l.positionSec ? Math.round((l.positionSec / l.durationSec) * 100) : 0;
    return {
      lesson: l,
      number: numbers.get(l.id)!,
      pct,
      time: l.durationSec ? (pct ? `${minutes(l.durationSec - l.positionSec)} left` : minutes(l.durationSec)) : "",
      plan: l.access === "locked" ? tierLabels[modules.find((m) => m.id === l.moduleId)!.minTier] : null,
    };
  });

  const done = lessons.filter((l) => l.completed).length;
  const locked = lessons.filter((l) => l.access === "locked").length;
  const pct = lessons.length ? Math.round((done / lessons.length) * 100) : 0;
  const weeks = weeklyActivity(lessons, now);

  let order = 0;
  const next = () => appear(order++);

  return (
    <>
      <header {...next()} className="dash-in mb-6">
        <h1 className="v2-display text-[24px] font-semibold leading-tight sm:text-[26px]">
          Welcome back, {first}
        </h1>
        {lessons.length > 0 && (
          <p className="mt-1 text-[15px] text-muted">{done === 0 ? "Your first lesson is ready when you are." : `You're ${pct}% of the way through the course.`}</p>
        )}
      </header>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6">
          {/* The one next step */}
          <section {...next()} aria-labelledby="hero-h" className="dash-in overflow-hidden rounded-2xl bg-[#0b1230] text-white">
            {resume ? (
              <>
                <div className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
                  <div className="min-w-0">
                    <p className="text-[13px] text-white/65">
                      {started ? "Continue" : done === 0 ? "Start with" : "Next"} lesson {numbers.get(resume.id)}
                    </p>
                    <h2 id="hero-h" className="v2-display mt-1.5 text-balance text-[24px] font-semibold leading-[1.15] sm:text-[28px]">
                      {resume.title}
                    </h2>
                    <p className="mt-2 text-[14px] text-white/65">
                      {resume.moduleTitle}
                      {resume.durationSec ? ` · ${started ? `${minutes(resume.durationSec - resume.positionSec)} left` : minutes(resume.durationSec)}` : ""}
                    </p>
                  </div>
                  <Link
                    href={resume.href}
                    className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 text-[15px] font-medium text-[#0b1230] transition-colors hover:bg-white/90"
                  >
                    <PlayIcon className="size-4" />
                    {started ? "Resume lesson" : "Start lesson"}
                  </Link>
                </div>
                {started && (
                  <div role="progressbar" aria-label="Lesson progress" aria-valuenow={watchedPct} aria-valuemin={0} aria-valuemax={100} className="h-1 bg-white/10">
                    <div className="dash-fill h-full bg-[#7c9bff]" style={{ width: `${watchedPct}%` }} />
                  </div>
                )}
              </>
            ) : (
              <div className="p-6 sm:p-8">
                <h2 id="hero-h" className="v2-display text-[24px] font-semibold leading-[1.15] sm:text-[28px]">
                  {lessons.length ? (locked ? "You've finished everything in your plan" : "You've finished the course") : "Your lessons are on the way"}
                </h2>
                <p className="mt-3 max-w-md text-[15px] leading-relaxed text-white/65">
                  {lessons.length
                    ? locked
                      ? `${locked} more lessons are waiting in the full course.`
                      : "Go back to any lesson whenever you want a refresher. New lessons will show up here."
                    : "The first lessons are being uploaded. Check back soon."}
                </p>
                {lessons.length > 0 && (
                  <Link
                    href={locked ? "/billing" : "/learn"}
                    className="mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-[15px] font-medium text-[#0b1230] transition-colors hover:bg-white/90"
                  >
                    {locked ? "See plans" : "Browse lessons"} <ArrowRight />
                  </Link>
                )}
              </div>
            )}
          </section>

          {modules.length > 0 && (
            <div {...next()} className="dash-in">
              <CoursePath modules={modules} currentId={resume?.moduleId} />
            </div>
          )}
          {upNext.length > 0 && (
            <div {...next()} className="dash-in">
              <UpNext items={upNext} />
            </div>
          )}
        </div>

        <aside {...next()} aria-label="This week and updates" className="dash-in grid items-start gap-6 md:grid-cols-2 xl:sticky xl:top-24 xl:grid-cols-1">
          <WeekCard days={weekDays(lessons, now)} lastWeek={weeks[4]!.count} />

          <section aria-labelledby="news-h" className={`${card} p-5 sm:p-6`}>
            <div className="flex items-baseline justify-between gap-4">
              <h2 id="news-h" className="text-[15px] font-semibold leading-tight">
                From {mentor.name}
              </h2>
              {latest && <p className="text-[12px] text-muted">{dateFmt.format(latest.createdAt)}</p>}
            </div>
            {latest ? (
              <>
                <p className="mt-4 text-[15px] font-medium leading-snug">{latest.title}</p>
                {latest.body && <p className="mt-1.5 line-clamp-4 text-[14px] leading-relaxed text-fg/70">{latest.body}</p>}
              </>
            ) : (
              // PLACEHOLDER until Roshan posts an announcement. Confirm the wording with him.
              <p className="mt-4 text-[14px] leading-relaxed text-fg/75">
                Welcome in, {first}. Take the lessons in order, write notes as you watch, and practise on paper before you trade with real money.
              </p>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
