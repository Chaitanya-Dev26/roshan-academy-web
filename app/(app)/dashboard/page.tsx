import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { announcement } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { getCourse, type CourseLesson, type CourseModule } from "@/lib/course";
import { dateFmt, tierLabels, watchTime } from "@/lib/course-meta";
import { mentor } from "@/lib/content";
import { weekDays, weeklyActivity } from "@/lib/dashboard";
import { DEMO, demoAnnouncements, demoCourse } from "@/lib/dashboard-demo";
import { Icon, PlayIcon } from "@/components/kit/icons";
import { button } from "@/components/kit/styles";
import { Card, CardLink, Meter, Page, PageSkeleton } from "@/components/kit/ui";
import { lessonNumber, moduleInfo, nextLesson, Ring, watchedPct } from "@/components/learn/course-ui";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <Suspense fallback={<PageSkeleton aside />}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  const user = await requireUser("/dashboard");
  const [real, [realLatest]] = await Promise.all([getCourse(user.id, user.role === "admin"), db.select().from(announcement).orderBy(desc(announcement.createdAt)).limit(1)]);

  const now = new Date();
  const first = user.name.split(/\s+/)[0] || user.name;
  // MOCK DATA while previewing the design (see lib/dashboard-demo.ts)
  const { modules, lessons } = DEMO ? demoCourse(now) : real;
  const latest = DEMO ? demoAnnouncements(now)[0] : realLatest;

  // Lesson numbers ("2.3") by id
  const numbers = new Map<string, string>();
  modules.forEach((m, mi) => m.lessons.forEach((l, li) => numbers.set(l.id, lessonNumber(mi, li))));

  const { lesson: resume, started } = nextLesson(lessons);
  // Under the main card: other lessons in progress, then the next ones in order
  const after = resume ? lessons.slice(lessons.indexOf(resume) + 1) : [];
  const upNext = [...started.filter((l) => l !== resume), ...after.filter((l) => !l.completed && !started.includes(l))].slice(0, 4);

  const done = lessons.filter((l) => l.completed).length;
  const pct = lessons.length ? Math.round((done / lessons.length) * 100) : 0;
  const lastWeek = weeklyActivity(lessons, now, 2)[0]!.value;

  return (
    <Page title={`Welcome back, ${first}`} subtitle={lessons.length === 0 ? undefined : done === 0 ? "Your first lesson is ready when you are." : `You've finished ${pct}% of the course.`}>
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <NextStep lesson={resume} number={resume ? numbers.get(resume.id)! : ""} lessons={lessons} />
          {modules.length > 0 && <CoursePath modules={modules} currentId={resume?.moduleId} />}
          {upNext.length > 0 && (
            <Card id="next-h" title="Up next" actions={<CardLink href="/learn">All lessons</CardLink>} flush>
              <ul className="divide-y divide-line">
                {upNext.map((l) => {
                  const watched = watchedPct(l);
                  const plan = l.access === "locked" ? tierLabels[modules.find((m) => m.id === l.moduleId)!.minTier] : null;
                  return (
                    <li key={l.id}>
                      <Link href={plan ? "/billing" : l.href} className="group flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-surface-2/60">
                        <span className="w-9 shrink-0 text-[14px] text-muted">
                          <span className="sr-only">Lesson </span>
                          {numbers.get(l.id)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 text-[15px] font-medium leading-snug sm:line-clamp-1">{l.title}</span>
                          <span className="mt-0.5 block truncate text-[13px] text-muted">{l.moduleTitle}</span>
                        </span>
                        <span className="shrink-0 text-right text-[13px] text-muted">
                          {plan ? (
                            <span className="inline-flex items-center gap-1.5">
                              <Icon name="lock" className="size-3.5" /> {plan} plan
                            </span>
                          ) : l.videoStatus !== "ready" ? (
                            "Coming soon"
                          ) : l.durationSec ? (
                            watched ? (
                              `${watchTime(l.durationSec - l.positionSec)} left`
                            ) : (
                              watchTime(l.durationSec)
                            )
                          ) : null}
                          {watched > 0 && <Meter value={watched / 100} className="ml-auto mt-1.5 h-1 w-20" />}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}
        </div>

        <aside aria-label="This week and updates" className="grid grid-cols-1 items-start gap-6 md:grid-cols-2 xl:grid-cols-1">
          <Week days={weekDays(lessons, now)} lastWeek={lastWeek} />
          <Card id="news-h" title={`From ${mentor.name}`} actions={latest && <span className="text-[13px] text-muted">{dateFmt.format(latest.createdAt)}</span>}>
            {latest ? (
              <>
                <p className="text-[15px] font-medium leading-snug">{latest.title}</p>
                {latest.body && <p className="mt-1.5 line-clamp-5 whitespace-pre-line text-[14px] leading-relaxed text-fg/75">{latest.body}</p>}
              </>
            ) : (
              // PLACEHOLDER until Roshan posts an announcement. Confirm the wording with him.
              <p className="text-[14px] leading-relaxed text-fg/75">Welcome in, {first}. Take the lessons in order, write notes as you watch, and practise on paper before you trade with real money.</p>
            )}
          </Card>
        </aside>
      </div>
    </Page>
  );
}

/** The one black panel on the page: the lesson to open now */
function NextStep({ lesson: l, number, lessons }: { lesson: CourseLesson | undefined; number: string; lessons: CourseLesson[] }) {
  const panel = "on-dark overflow-hidden rounded-xl bg-fg text-white";
  const title = "v2-display text-balance text-[24px] font-semibold leading-[1.15] sm:text-[28px]";
  if (l) {
    const watched = watchedPct(l);
    return (
      <section aria-labelledby="hero-h" className={panel}>
        <div className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div className="min-w-0">
            <p className="text-[14px] text-white/70">
              {watched ? "Continue" : lessons.some((x) => x.completed) ? "Next up:" : "Start with"} lesson {number}
            </p>
            <h2 id="hero-h" className={`mt-1.5 ${title}`}>
              {l.title}
            </h2>
            <p className="mt-2 text-[14px] text-white/70">
              {l.moduleTitle}
              {l.durationSec ? ` · ${watched ? `${watchTime(l.durationSec - l.positionSec)} left` : watchTime(l.durationSec)}` : ""}
            </p>
          </div>
          <Link href={l.href} className={button("inverse", "lg")}>
            <PlayIcon />
            {watched ? "Resume lesson" : "Start lesson"}
          </Link>
        </div>
        {watched > 0 && <Meter value={watched / 100} label="Lesson progress" className="h-1 rounded-none" dark />}
      </section>
    );
  }

  const locked = lessons.filter((x) => x.access === "locked").length;
  const [heading, text, href, label] =
    lessons.length === 0
      ? ["Your lessons are on the way", "The first lessons are being uploaded. Check back soon.", null, null]
      : locked === lessons.length
        ? ["Choose a plan to start watching", `${locked} lessons are ready for you.`, "/billing", "See plans"]
        : locked
          ? ["You've finished everything in your plan", `${locked} more ${locked === 1 ? "lesson is" : "lessons are"} waiting in the bigger plans.`, "/billing", "See plans"]
          : ["You've finished the course", "Go back to any lesson whenever you want a refresher. New lessons will show up here.", "/learn", "Browse lessons"];
  return (
    <section aria-labelledby="hero-h" className={`${panel} p-6 sm:p-8`}>
      <h2 id="hero-h" className={title}>
        {heading}
      </h2>
      <p className="mt-3 max-w-md text-[15px] leading-relaxed text-white/70">{text}</p>
      {href && (
        <Link href={href} className={`${button("inverse", "lg")} mt-6`}>
          {label} <Icon name="arrow" />
        </Link>
      )}
    </section>
  );
}

/** Every module as one path: side by side on wide screens, top to bottom on phones */
function CoursePath({ modules, currentId }: { modules: CourseModule[]; currentId?: string }) {
  const lessons = modules.flatMap((m) => m.lessons);
  return (
    <Card
      id="path-h"
      title="Your course"
      actions={
        <p className="text-[13px] text-muted">
          {lessons.filter((l) => l.completed).length} of {lessons.length} lessons finished
        </p>
      }
    >
      <ol className="scroll-quiet md:grid md:auto-cols-[minmax(108px,1fr)] md:grid-flow-col md:overflow-x-auto">
        {modules.map((m, i) => {
          const { total, done, state } = moduleInfo(m);
          const current = m.id === currentId;
          const last = i === modules.length - 1;
          const dot = "grid size-9 shrink-0 place-items-center rounded-full text-[13px] font-semibold";
          return (
            <li key={m.id} className="flex gap-3.5 md:block">
              <span className="flex flex-col items-center md:flex-row" aria-hidden>
                {state === "done" ? (
                  <span className={`${dot} bg-fg text-white`}>
                    <Icon name="check" stroke={2} />
                  </span>
                ) : state === "locked" ? (
                  <span className={`${dot} bg-surface-2 text-fg/60`}>
                    <Icon name="lock" />
                  </span>
                ) : state === "progress" || current ? (
                  <Ring value={total ? done / total : 0}>{i + 1}</Ring>
                ) : (
                  <span className={`${dot} border border-line-strong font-medium text-muted`}>{i + 1}</span>
                )}
                {!last && <span className={`my-1.5 w-px flex-1 md:mx-2 md:my-0 md:h-px md:w-auto ${state === "done" ? "bg-fg" : "bg-line-strong"}`} />}
              </span>
              <Link href={`/learn/${m.slug}`} className={`group block min-w-0 rounded md:pr-3 md:pt-3 ${last ? "" : "max-md:pb-5"}`}>
                <span className={`block text-[14px] leading-snug underline-offset-4 group-hover:underline ${current ? "font-semibold" : "font-medium"}`}>
                  <span className="sr-only">Module {i + 1}: </span>
                  {m.title}
                </span>
                <span className="mt-0.5 block text-[13px] text-muted">
                  {state === "locked" ? `${tierLabels[m.minTier]} plan` : state === "done" ? "Finished" : total ? `${done} of ${total}` : "Coming soon"}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

/** This week: a mark for each day a lesson was finished */
function Week({ days, lastWeek }: { days: ReturnType<typeof weekDays>; lastWeek: number }) {
  const total = days.reduce((s, d) => s + d.count, 0);
  return (
    <Card id="week-h" title="This week" actions={<CardLink href="/progress">My progress</CardLink>}>
      <ol className="grid grid-cols-7 gap-1.5">
        {days.map((d) => (
          <li key={d.name} className="flex flex-col items-center gap-1.5">
            <span aria-hidden className={`grid size-8 place-items-center rounded-full ${d.count ? "bg-fg text-white" : d.today ? "border-2 border-fg" : d.future ? "border border-line" : "bg-surface-2"}`}>
              {d.count > 0 && <Icon name="check" className="size-3.5" stroke={2} />}
            </span>
            <span aria-hidden className={`text-[13px] ${d.today ? "font-semibold" : "text-muted"}`}>
              {d.name[0]}
            </span>
            <span className="sr-only">
              {d.name}: {d.count} finished
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-[14px] text-muted">{total === 0 ? "Finish a lesson to mark today." : `${total} ${total === 1 ? "lesson" : "lessons"} finished, ${lastWeek} last week`}</p>
    </Card>
  );
}
