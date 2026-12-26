import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/session";
import { getCourse, type CourseLesson, type CourseModule } from "@/lib/course";
import { tierLabels, watchTime } from "@/lib/course-meta";
import { DEMO, demoCourse } from "@/lib/dashboard-demo";
import { Icon, PlayIcon } from "@/components/kit/icons";
import { card, h2 } from "@/components/kit/styles";
import { Card, Empty, Meter, Page, PageSkeleton, Status, type StatusState } from "@/components/kit/ui";
import AdminStrip from "@/components/learn/AdminStrip";
import { Picture } from "@/components/learn/Art";
import { lessonNumber, moduleInfo, nextLesson, watchedPct } from "@/components/learn/course-ui";

export const metadata: Metadata = { title: "Course" };

export default function CoursePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Course />
    </Suspense>
  );
}

const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;
const grid = "grid gap-5 sm:grid-cols-2 lg:grid-cols-3";

async function Course() {
  const user = await requireUser("/learn");
  const isAdmin = user.role === "admin";
  const real = await getCourse(user.id, isAdmin);
  // MOCK DATA while previewing the design (see lib/dashboard-demo.ts)
  const { modules, lessons } = DEMO ? demoCourse(new Date()) : real;
  const length = lessons.reduce((s, l) => s + (l.durationSec ?? 0), 0);
  const { lesson: resume } = nextLesson(lessons);

  const strip = isAdmin && !DEMO && (
    <AdminStrip edit={{ href: "/admin/content", label: "Edit modules" }}>This is how students see your course. For you, every plan is unlocked.</AdminStrip>
  );

  if (modules.length === 0) {
    return (
      <>
        {strip}
        <Page title="Your course">
          <Card>
            <Empty icon="course" title="The first lessons are on their way">
              They show up here as soon as they&apos;re ready.
            </Empty>
          </Card>
        </Page>
      </>
    );
  }
  return (
    <>
      {strip}
      <Page title="Your course" subtitle={[plural(modules.length, "module"), plural(lessons.length, "lesson"), length ? `${watchTime(length)} of video` : null].filter(Boolean).join(" · ")}>
        <div className="space-y-9">
          {resume && <Resume lesson={resume} modules={modules} firstTime={!lessons.some((l) => l.completed)} />}
          <section aria-labelledby="modules-h">
            <h2 id="modules-h" className={h2}>
              All modules
            </h2>
            <ol className={`mt-4 ${grid}`}>
              {modules.map((m, i) => (
                <ModuleCard key={m.id} module={m} index={i} />
              ))}
            </ol>
          </section>
        </div>
      </Page>
    </>
  );
}

/** The lesson to carry on with, as one small card the size of a module card */
function Resume({ lesson: l, modules, firstTime }: { lesson: CourseLesson; modules: CourseModule[]; firstTime: boolean }) {
  const mi = modules.findIndex((m) => m.id === l.moduleId);
  const pct = watchedPct(l);
  return (
    <section aria-labelledby="resume-h">
      <h2 id="resume-h" className={h2}>
        {pct ? "Continue where you stopped" : firstTime ? "Start here" : "Up next"}
      </h2>
      <div className="mt-4 max-w-[400px]">
        <Link href={l.href} className={`${card} group flex items-center gap-4 p-3 pr-4 transition-colors hover:border-fg/40`}>
          <span className="relative block aspect-video w-32 shrink-0 overflow-hidden rounded-lg">
            <Picture src={l.thumbnailUrl} seed={l.id} />
            <span className="absolute inset-0 grid place-items-center" aria-hidden>
              <span className="grid size-9 place-items-center rounded-full bg-fg text-white transition-transform group-hover:scale-110">
                <PlayIcon className="ml-0.5 size-3.5" />
              </span>
            </span>
          </span>
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 text-[15px] font-semibold leading-snug">
              <span className="mr-0.5 font-normal text-muted">{lessonNumber(mi, modules[mi]!.lessons.indexOf(l))} </span>
              {l.title}
            </span>
            <span className="mt-1 block truncate text-[13px] text-muted">{l.durationSec ? (pct ? `${watchTime(l.durationSec - l.positionSec)} left` : watchTime(l.durationSec)) : modules[mi]!.title}</span>
            {pct > 0 && <Meter value={pct / 100} label={`${pct}% watched`} className="mt-2 h-1" />}
          </span>
        </Link>
      </div>
    </section>
  );
}

const marks: Record<ReturnType<typeof moduleInfo>["state"], { state: StatusState; label: string } | null> = {
  done: { state: "on", label: "Finished" },
  progress: { state: "half", label: "In progress" },
  new: { state: "off", label: "Not started" },
  empty: { state: "off", label: "Coming soon" },
  locked: null,
};

/** One module: picture, title, what it covers and how far along it is. Opens the module's page. */
function ModuleCard({ module: m, index }: { module: CourseModule; index: number }) {
  const { total, done, length, state } = moduleInfo(m);
  const mark = marks[state];
  return (
    <li>
      <Link href={`/learn/${m.slug}`} className={`${card} group flex h-full flex-col overflow-hidden transition-colors hover:border-fg/40`}>
        <span className="relative block aspect-video overflow-hidden border-b border-line">
          <Picture src={m.coverUrl} seed={m.slug} number={String(index + 1).padStart(2, "0")} className={state === "locked" ? "opacity-60" : ""} />
        </span>
        <span className="flex flex-1 flex-col p-5">
          <span className="flex items-center justify-between gap-3 text-[13px] text-muted">
            <span className="whitespace-nowrap">Module {index + 1}</span>
            {mark ? (
              <Status state={mark.state}>{mark.label}</Status>
            ) : (
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap font-medium text-fg">
                <Icon name="lock" className="size-3.5" />
                <span>
                  {tierLabels[m.minTier]}
                  {/* No room for it in the narrow three-column cards */}
                  <span className="lg:max-xl:sr-only"> plan</span>
                </span>
              </span>
            )}
          </span>
          <span className="v2-display mt-2 block text-[18px] font-semibold leading-snug underline-offset-4 group-hover:underline">{m.title}</span>
          {m.description && <span className="mt-1.5 line-clamp-2 block text-[14px] leading-relaxed text-muted">{m.description}</span>}
          {total > 0 && (
            <span className="mt-auto block pt-5">
              <span className="flex items-center justify-between gap-3 text-[13px] text-muted">
                <span>
                  {plural(total, "lesson")}
                  {length > 0 && ` · ${watchTime(length)}`}
                </span>
                {state !== "locked" && (
                  <span>
                    {done}/{total}
                  </span>
                )}
              </span>
              {state !== "locked" && <Meter value={done / total} className="mt-2 h-1.5" />}
            </span>
          )}
        </span>
      </Link>
    </li>
  );
}
