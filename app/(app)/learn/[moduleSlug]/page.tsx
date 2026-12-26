import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/session";
import { getCourse, type CourseModule } from "@/lib/course";
import { tierLabels } from "@/lib/course-meta";
import { mentor } from "@/lib/content";
import { moduleDetails } from "@/lib/module-details";
import { DEMO, demoCourse } from "@/lib/dashboard-demo";
import { lessonNumber } from "@/components/learn/LearnUI";
import { ScrollToCurrent } from "@/components/learn/light/LessonControls";
import VideoRow from "@/components/learn/light/VideoRow";
import { hours } from "@/components/learn/light/time";
import { ArrowRight, Check, LessonArt, Lock, PlayIcon, card } from "@/components/dashboard/DashboardUI";

export const metadata: Metadata = { title: "Module" };

export default function ModulePage({ params }: PageProps<"/learn/[moduleSlug]">) {
  return (
    <Suspense fallback={<ModuleSkeleton />}>
      <Module params={params} />
    </Suspense>
  );
}

const grid = "mx-auto grid w-full max-w-[1320px] px-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-x-10 lg:px-8 xl:grid-cols-[minmax(0,1fr)_380px]";
// The navy band runs edge to edge behind the title: a wide shadow, cut off above and below
const band = "bg-[#0b1230] text-white shadow-[0_0_0_100vmax_#0b1230] [clip-path:inset(0_-100vmax)]";

function ModuleSkeleton() {
  return (
    <div aria-hidden className={`${grid} animate-pulse`}>
      <div className={`${band} h-[260px] lg:col-span-2`} />
      <div className={`${card} mt-8 h-64`} />
      <div className={`${card} mt-8 hidden h-96 lg:block`} />
    </div>
  );
}

const heading = "v2-display text-[20px] font-semibold leading-tight";

async function Module({ params }: { params: Promise<{ moduleSlug: string }> }) {
  const { moduleSlug } = await params;
  const user = await requireUser(`/learn/${encodeURIComponent(moduleSlug)}`);
  // MOCK DATA while previewing the design (see lib/dashboard-demo.ts)
  const { modules } = DEMO ? demoCourse(new Date()) : await getCourse(user.id, user.role === "admin");
  const mi = modules.findIndex((m) => m.slug === moduleSlug);
  const m = modules[mi];
  if (!m) notFound();

  const details = moduleDetails[m.slug];
  const total = m.lessons.length;
  const length = m.lessons.reduce((s, l) => s + (l.durationSec ?? 0), 0);
  const facts = [total ? `${total} ${total === 1 ? "lesson" : "lessons"}` : "Coming soon", length ? `${hours(length)} of video` : null, `${tierLabels[m.minTier]} plan`].filter(Boolean);
  const following = modules[mi + 1];

  return (
    <div className={`${grid} pb-12 lg:grid-rows-[auto_auto_1fr]`}>
      <header className={`${band} py-8 lg:col-start-1 lg:row-start-1 lg:min-h-[260px] lg:py-12`}>
        <p className="text-[14px] text-white/65">
          Module {mi + 1} of {modules.length}
          {!m.published && " · Draft"}
        </p>
        <h1 className="v2-display mt-2 text-balance text-[30px] font-semibold leading-[1.1] sm:text-[40px]">{m.title}</h1>
        {m.description && <p className="mt-4 max-w-2xl text-[16px] leading-relaxed text-white/80 sm:text-[18px]">{m.description}</p>}
        <p className="mt-5 text-[14px] text-white/65">{facts.join(" · ")}</p>
        <p className="mt-1.5 text-[14px] text-white/65">
          Taught by <span className="text-white">{mentor.name}</span>
        </p>
      </header>

      {details && (
        <section aria-labelledby="learn-h" className={`${card} mt-6 p-5 sm:p-7 lg:col-start-1 lg:row-start-2 lg:mt-8`}>
          <h2 id="learn-h" className={heading}>
            What you&apos;ll learn
          </h2>
          <ul className="mt-5 grid gap-x-8 gap-y-3.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {details.learn.map((t) => (
              <li key={t} className="flex gap-3 text-[15px] leading-snug text-fg/85">
                <Check className="mt-0.5 size-4 shrink-0 text-accent" />
                {t}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* This module's videos: starts inside the navy band and stays in view on wide screens */}
      <div className="mt-6 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:mt-8">
        <Videos module={m} index={mi} />
      </div>

      <div className="mt-10 space-y-10 lg:col-start-1 lg:row-start-3">
        <section aria-labelledby="includes-h">
          <h2 id="includes-h" className={heading}>
            This module includes
          </h2>
          <ul className="mt-4 grid gap-x-8 gap-y-3 text-[15px] text-fg/85 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <Included d="M2.5 4h11v8h-11zM7 6.3v3.4L9.8 8z">{length ? `${hours(length)} of video` : "Video lessons"}</Included>
            <Included d="M3 4h10M3 8h10M3 12h6">Notes linked to the moment in the video</Included>
            <Included d="M8 2.5a5.5 5.5 0 1 0 5.5 5.5M8 5v3l2 1.3M10.5 2.8l3 .2-.4 3">Carry on from where you stopped</Included>
            <Included d="M5 2.5h6v11H5zM7.3 11.7h1.4">Watch on your phone or computer</Included>
          </ul>
        </section>

        {details && (
          <>
            <section aria-labelledby="about-h">
              <h2 id="about-h" className={heading}>
                About this module
              </h2>
              <div className="mt-4 max-w-3xl space-y-4 text-[15px] leading-[1.75] text-fg/80">
                {details.about.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
            </section>
            <div className="grid gap-10 sm:grid-cols-2 sm:gap-8 lg:grid-cols-1 xl:grid-cols-2">
              <Bullets id="before-h" title="Before you start" items={details.before} />
              <Bullets id="for-h" title="Who it's for" items={details.audience} />
            </div>
          </>
        )}

        <section aria-labelledby="mentor-h">
          <h2 id="mentor-h" className={heading}>
            Your mentor
          </h2>
          <p className="mt-4 text-[15px] font-semibold">{mentor.name}</p>
          <p className="text-[14px] text-muted">{mentor.role}</p>
          <p className="mt-3 max-w-3xl text-[15px] leading-[1.75] text-fg/80">{mentor.paragraph}</p>
        </section>

        {following && (
          <Link href={`/learn/${following.slug}`} className="group flex items-center justify-between gap-4 border-t border-line pt-6">
            <span>
              <span className="block text-[13px] text-muted">Next module</span>
              <span className="mt-0.5 block text-[16px] font-semibold group-hover:text-accent">{following.title}</span>
            </span>
            <ArrowRight className="size-4 text-fg/50 transition-transform group-hover:translate-x-0.5" />
          </Link>
        )}
      </div>
    </div>
  );
}

function Included({ d, children }: { d: string; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3">
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" className="size-[18px] shrink-0 text-fg/55" aria-hidden>
        <path d={d} />
      </svg>
      {children}
    </li>
  );
}

function Bullets({ id, title, items }: { id: string; title: string; items: string[] }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className={heading}>
        {title}
      </h2>
      <ul className="mt-4 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-fg/80 marker:text-fg/35">
        {items.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </section>
  );
}

function Videos({ module: m, index }: { module: CourseModule; index: number }) {
  const total = m.lessons.length;
  const done = m.lessons.filter((l) => l.completed).length;
  const watchable = m.lessons.filter((l) => l.access === "watch");
  const locked = total > 0 && watchable.length === 0;
  const finished = total > 0 && done === total;
  // Last one started and not finished, else the first not done yet, else the first (to watch again)
  const started = watchable.filter((l) => !l.completed && l.positionSec > 0 && l.watchedAt).sort((a, b) => b.watchedAt!.getTime() - a.watchedAt!.getTime())[0];
  const main = started ?? watchable.find((l) => !l.completed) ?? watchable[0];
  const shown = main ?? m.lessons[0];
  const number = shown ? lessonNumber(index, m.lessons.indexOf(shown)) : "";

  return (
    <section aria-labelledby="videos-h" className="flex flex-col overflow-hidden rounded-2xl border border-line bg-white lg:sticky lg:top-20 lg:max-h-[calc(100svh-6rem)] lg:border-0 lg:shadow-[0_12px_32px_-16px_rgba(11,18,48,0.25)]">
      {shown && (
        <Link href={main ? main.href : "/billing"} className="group relative block aspect-video shrink-0 overflow-hidden rounded-t-[15px] bg-[#0b1230] text-white lg:max-h-[26svh] lg:w-full lg:border lg:border-white/15">
          {shown.thumbnailUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- video thumbnail from the CDN, purely decorative
            <img src={shown.thumbnailUrl} alt="" className="absolute inset-0 size-full object-cover" />
          ) : (
            <LessonArt number={null} seed={shown.id} />
          )}
          <span className="absolute inset-0 bg-[#0b1230]/45 transition-colors group-hover:bg-[#0b1230]/30" aria-hidden />
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-5 text-center">
            <span className="grid size-14 place-items-center rounded-full bg-white text-[#0b1230]">{main ? <PlayIcon className="ml-0.5 size-5" /> : <Lock className="size-5" />}</span>
            <span className="text-[15px] font-semibold">
              {!main ? `See the ${tierLabels[m.minTier]} plan` : started ? `Continue lesson ${number}` : finished ? "Watch again" : `Start lesson ${number}`}
            </span>
          </span>
        </Link>
      )}
      <div className="shrink-0 border-b border-line px-5 py-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="videos-h" className="text-[15px] font-semibold">
            Videos in this module
          </h2>
          {total > 0 && <p className="shrink-0 text-[13px] text-muted">{locked ? `${total} videos` : `${done} of ${total} done`}</p>}
        </div>
        {locked && <p className="mt-1 text-[13px] text-muted">Included in the {tierLabels[m.minTier]} plan.</p>}
        {total > 0 && !locked && (
          <div role="progressbar" aria-label="Module progress" aria-valuenow={Math.round((done / total) * 100)} aria-valuemin={0} aria-valuemax={100} className="mt-3 h-1 overflow-hidden rounded-full bg-surface-2">
            <div className={`h-full rounded-full ${finished ? "bg-up" : "bg-accent"}`} style={{ width: `${(done / total) * 100}%` }} />
          </div>
        )}
      </div>
      {total ? (
        <ScrollToCurrent className="relative min-h-0 flex-1 overflow-y-auto">
          <ol className="py-1">
            {m.lessons.map((l, li) => (
              <VideoRow key={l.id} lesson={l} number={lessonNumber(index, li)} current={l === main && !finished ? "next" : undefined} />
            ))}
          </ol>
        </ScrollToCurrent>
      ) : (
        <p className="px-5 py-10 text-center text-[14px] text-muted">The videos for this module are on their way.</p>
      )}
    </section>
  );
}
