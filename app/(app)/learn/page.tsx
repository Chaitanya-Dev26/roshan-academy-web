import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/session";
import { getCourse, type CourseLesson, type CourseModule } from "@/lib/course";
import { tierLabels } from "@/lib/course-meta";
import { DEMO, demoCourse } from "@/lib/dashboard-demo";
import { hours } from "@/components/learn/light/time";
import { ArrowRight, Check, LessonArt, Lock, PlayIcon, card } from "@/components/dashboard/DashboardUI";
import { lessonNumber } from "@/components/learn/LearnUI";

export const metadata: Metadata = { title: "Course" };

const page = "mx-auto w-full max-w-[1240px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8";

export default function CoursePage() {
  return (
    <div className={page}>
      <Suspense fallback={<CourseSkeleton />}>
        <Course />
      </Suspense>
    </div>
  );
}

function CourseSkeleton() {
  return (
    <div aria-hidden className="animate-pulse">
      <div className="h-9 w-56 rounded-lg bg-surface-2" />
      <div className={`${card} mt-8 h-24 sm:w-1/2 lg:w-1/3`} />
      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className={`${card} h-80`} />
        ))}
      </div>
    </div>
  );
}

type State = "done" | "progress" | "new" | "locked";

function stateOf(m: CourseModule): State {
  const total = m.lessons.length;
  if (total && m.lessons.every((l) => l.access === "locked")) return "locked";
  const done = m.lessons.filter((l) => l.completed).length;
  if (total && done === total) return "done";
  return done > 0 || m.lessons.some((l) => l.positionSec > 0) ? "progress" : "new";
}

async function Course() {
  const user = await requireUser("/learn");
  const real = await getCourse(user.id, user.role === "admin");
  // MOCK DATA while previewing the design (see lib/dashboard-demo.ts)
  const { modules, lessons } = DEMO ? demoCourse(new Date()) : real;

  const done = lessons.filter((l) => l.completed).length;
  const length = lessons.reduce((s, l) => s + (l.durationSec ?? 0), 0);
  const watchable = lessons.filter((l) => l.access === "watch");
  // Last lesson started and not finished, else the first one not done yet
  const resume =
    watchable.filter((l) => !l.completed && l.positionSec > 0 && l.watchedAt).sort((a, b) => b.watchedAt!.getTime() - a.watchedAt!.getTime())[0] ??
    watchable.find((l) => !l.completed);

  return (
    <>
      <header className="dash-in">
        <h1 className="v2-display text-[28px] font-semibold leading-tight sm:text-[32px]">Your course</h1>
        <p className="mt-1.5 text-[15px] text-muted">
          {modules.length} modules · {lessons.length} lessons
          {length > 0 && ` · ${hours(length)} of video`}
          {lessons.length > 0 && ` · ${done} done`}
        </p>
      </header>

      {modules.length ? (
        <>
          {resume && <Resume lesson={resume} modules={modules} firstTime={done === 0 && resume.positionSec === 0} />}

          <section aria-labelledby="modules-h" className="dash-in mt-10" style={{ "--d": "120ms" } as React.CSSProperties}>
            <h2 id="modules-h" className="v2-display text-[20px] font-semibold leading-tight">
              All modules
            </h2>
            <ol className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {modules.map((m, i) => (
                <ModuleCard key={m.id} module={m} index={i} current={m.id === resume?.moduleId} />
              ))}
            </ol>
          </section>
        </>
      ) : (
        <p className={`${card} mt-8 px-6 py-14 text-center text-[15px] text-muted`}>The first lessons are on their way. Check back soon.</p>
      )}
    </>
  );
}

/** Video thumbnail, or the drawn chart when there isn't one */
function Thumb({ src, seed, number }: { src: string | null; seed: string; number: string | null }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element -- video thumbnail from the CDN, purely decorative
    <img src={src} alt="" className="absolute inset-0 size-full object-cover" />
  ) : (
    <LessonArt number={number} seed={seed} />
  );
}

/** The lesson to carry on with, as one small card the size of a module card */
function Resume({ lesson: l, modules, firstTime }: { lesson: CourseLesson; modules: CourseModule[]; firstTime: boolean }) {
  const mi = modules.findIndex((m) => m.id === l.moduleId);
  const number = lessonNumber(mi, modules[mi]!.lessons.indexOf(l));
  const pct = l.durationSec && l.positionSec ? Math.round((l.positionSec / l.durationSec) * 100) : 0;
  const label = pct ? "Continue where you stopped" : firstTime ? "Start the course" : "Up next";
  return (
    <section aria-labelledby="resume-h" className="dash-in mt-7" style={{ "--d": "60ms" } as React.CSSProperties}>
      <h2 id="resume-h" className="v2-display text-[20px] font-semibold leading-tight">
        {label}
      </h2>
      <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <Link href={l.href} className={`${card} group flex items-center gap-4 p-3 pr-4 transition-colors hover:border-line-strong`}>
          <span className="relative block aspect-video w-32 shrink-0 overflow-hidden rounded-xl bg-[#0b1230]">
            <Thumb src={l.thumbnailUrl} seed={l.id} number={null} />
            <span className="absolute inset-0 grid place-items-center bg-[#0b1230]/30" aria-hidden>
              <span className="grid size-9 place-items-center rounded-full bg-white text-[#0b1230]">
                <PlayIcon className="ml-0.5 size-3.5" />
              </span>
            </span>
            {pct > 0 && (
              <span className="absolute inset-x-0 bottom-0 h-1 bg-white/25" aria-hidden>
                <span className="block h-full bg-accent" style={{ width: `${pct}%` }} />
              </span>
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 text-[15px] font-semibold leading-snug group-hover:text-accent">
              <span className="mr-1.5 font-normal text-muted">{number}</span>
              {l.title}
            </span>
            <span className="mt-1 block truncate text-[13px] text-muted">
              {pct ? `${pct}% watched` : `Module ${mi + 1}`}
              {l.durationSec ? ` · ${hours(pct ? l.durationSec - l.positionSec : l.durationSec)}${pct ? " left" : ""}` : ""}
            </span>
          </span>
        </Link>
      </div>
    </section>
  );
}

/** One module: thumbnail, status, title, what it covers and how far along it is. Opens the module's page. */
function ModuleCard({ module: m, index, current }: { module: CourseModule; index: number; current: boolean }) {
  const st = stateOf(m);
  const total = m.lessons.length;
  const done = m.lessons.filter((l) => l.completed).length;
  const length = m.lessons.reduce((s, l) => s + (l.durationSec ?? 0), 0);
  const pct = total ? Math.round((done / total) * 100) : 0;
  // Until modules get their own picture: the first lesson's video thumbnail, else the drawn chart
  const cover = m.lessons.find((l) => l.thumbnailUrl)?.thumbnailUrl ?? null;
  return (
    <li>
      <Link
        href={`/learn/${m.slug}`}
        className={`${card} group flex h-full flex-col overflow-hidden transition-[border-color,box-shadow] hover:border-line-strong hover:shadow-[0_12px_32px_-18px_rgba(11,18,48,0.3)] ${current ? "border-accent/40" : ""}`}
      >
        <span className="relative block aspect-video overflow-hidden bg-[#0b1230]">
          <Thumb src={cover} seed={m.id} number={String(index + 1).padStart(2, "0")} />
          {st === "locked" && (
            <span className="absolute inset-0 grid place-items-center bg-[#0b1230]/55" aria-hidden>
              <span className="grid size-11 place-items-center rounded-full bg-white/10 text-white ring-1 ring-white/25">
                <Lock className="size-5" />
              </span>
            </span>
          )}
          {st === "done" && (
            <span className="absolute right-3 top-3 grid size-8 place-items-center rounded-full bg-up text-white" aria-hidden>
              <Check className="size-4" />
            </span>
          )}
        </span>
        <span className="flex flex-1 flex-col p-5">
          <span className="flex items-center justify-between gap-3 text-[13px]">
            <span className="text-muted">Module {index + 1}</span>
            <span className={`font-medium ${st === "done" ? "text-up" : st === "progress" ? "text-accent" : "text-muted"}`}>
              {st === "done" ? "Completed" : st === "progress" ? "In progress" : st === "locked" ? `${tierLabels[m.minTier]} plan` : total ? "Not started" : "Coming soon"}
              {!m.published && " · Draft"}
            </span>
          </span>
          <span className={`v2-display mt-1.5 block text-[19px] font-semibold leading-snug group-hover:text-accent ${st === "locked" ? "text-fg/70" : ""}`}>{m.title}</span>
          {m.description && <span className="mt-2 line-clamp-2 block text-[14px] leading-relaxed text-muted">{m.description}</span>}
          <span className="mt-auto block pt-5">
            <span className="flex items-center justify-between gap-3 text-[13px] text-muted">
              <span className="whitespace-nowrap">
                {total} {total === 1 ? "lesson" : "lessons"}
                {length > 0 && ` · ${hours(length)}`}
              </span>
              {st === "locked" ? (
                <ArrowRight className="size-4 shrink-0 text-fg/50 transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
              ) : (
                total > 0 && (
                  <span>
                    {done}/{total}
                  </span>
                )
              )}
            </span>
            {st !== "locked" && total > 0 && (
              <span className="mt-2.5 block h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
                <span className={`block h-full rounded-full ${st === "done" ? "bg-up" : "bg-accent"}`} style={{ width: `${pct}%` }} />
              </span>
            )}
          </span>
        </span>
      </Link>
    </li>
  );
}
