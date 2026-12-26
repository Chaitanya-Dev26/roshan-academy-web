import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/session";
import { getCourse, type CourseModule } from "@/lib/course";
import { tierLabels, watchTime } from "@/lib/course-meta";
import { mentor } from "@/lib/content";
import { moduleDetails } from "@/lib/module-details";
import { DEMO, demoCourse } from "@/lib/dashboard-demo";
import { Icon, PlayIcon, type IconName } from "@/components/kit/icons";
import { button, card } from "@/components/kit/styles";
import { Meter, Tag } from "@/components/kit/ui";
import { Picture } from "@/components/learn/Art";
import { lessonNumber, moduleInfo, nextLesson, VideoRow, watchedPct } from "@/components/learn/course-ui";
import { ScrollToCurrent } from "@/components/learn/LessonControls";

export const metadata: Metadata = { title: "Module" };

export default function ModulePage({ params }: PageProps<"/learn/[moduleSlug]">) {
  return (
    <Suspense fallback={<ModuleSkeleton />}>
      <Module params={params} />
    </Suspense>
  );
}

const grid = "mx-auto grid w-full max-w-[1240px] px-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-x-10 lg:px-8 xl:grid-cols-[minmax(0,1fr)_380px]";
// The black band runs edge to edge behind the title: a wide shadow, cut off above and below
const band = "on-dark bg-fg text-white shadow-[0_0_0_100vmax_#0a0a0a] [clip-path:inset(0_-100vmax)]";

function ModuleSkeleton() {
  return (
    <div aria-hidden className={`${grid} animate-pulse`}>
      <div className={`${band} h-[250px] lg:col-span-2`} />
      <div className={`${card} mt-8 h-64`} />
      <div className={`${card} mt-8 hidden h-96 lg:block`} />
    </div>
  );
}

const heading = "v2-display text-[19px] font-semibold leading-tight";

async function Module({ params }: { params: Promise<{ moduleSlug: string }> }) {
  const { moduleSlug } = await params;
  const user = await requireUser(`/learn/${encodeURIComponent(moduleSlug)}`);
  // MOCK DATA while previewing the design (see lib/dashboard-demo.ts)
  const { modules } = DEMO ? demoCourse(new Date()) : await getCourse(user.id, user.role === "admin");
  const mi = modules.findIndex((m) => m.slug === moduleSlug);
  const m = modules[mi];
  if (!m) notFound();

  const details = moduleDetails[m.slug];
  // What the admin wrote for this module wins over the text in the code
  const learn = m.outcomes.length ? m.outcomes : (details?.learn ?? []);
  const { total, length } = moduleInfo(m);
  const facts = [total ? `${total} ${total === 1 ? "lesson" : "lessons"}` : "Coming soon", length ? `${watchTime(length)} of video` : null, `Taught by ${mentor.name}`].filter(Boolean);
  const following = modules[mi + 1];

  return (
    <div className={`${grid} pb-12 lg:grid-rows-[auto_auto_1fr]`}>
      <header className={`${band} py-7 lg:col-start-1 lg:row-start-1 lg:min-h-[250px] lg:py-9`}>
        <Link href="/learn" className="inline-flex items-center gap-1.5 rounded text-[13px] text-white/70 transition-colors hover:text-white">
          <Icon name="left" className="size-3.5" /> Your course
        </Link>
        <p className="mt-5 flex items-center gap-2.5 text-[14px] text-white/70">
          Module {mi + 1} of {modules.length}
          {!m.published && <span className="rounded-md border border-white/40 px-1.5 text-[12px] leading-5 text-white">Draft</span>}
        </p>
        <h1 className="v2-display mt-1.5 text-balance text-[28px] font-semibold leading-[1.1] sm:text-[36px]">{m.title}</h1>
        {m.description && <p className="mt-3 max-w-2xl text-[16px] leading-relaxed text-white/85">{m.description}</p>}
        <p className="mt-4 text-[14px] text-white/70">{facts.join(" · ")}</p>
      </header>

      {learn.length > 0 && (
        <section aria-labelledby="learn-h" className={`${card} mt-6 p-5 sm:p-6 lg:col-start-1 lg:row-start-2 lg:mt-8`}>
          <h2 id="learn-h" className={heading}>
            What you&apos;ll learn
          </h2>
          <ul className="mt-5 grid gap-x-8 gap-y-3.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {learn.map((t) => (
              <li key={t} className="flex gap-3 text-[15px] leading-snug text-fg/85">
                <Icon name="check" className="mt-0.5 size-4 text-fg" stroke={1.8} />
                {t}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* This module's videos: starts inside the black band and stays in view on wide screens */}
      <div className="mt-6 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:mt-9">
        <Videos module={m} index={mi} />
      </div>

      <div className="mt-10 space-y-10 lg:col-start-1 lg:row-start-3">
        <section aria-labelledby="includes-h">
          <h2 id="includes-h" className={heading}>
            This module includes
          </h2>
          <ul className="mt-4 grid gap-x-8 gap-y-3 text-[15px] text-fg/85 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <Included icon="video">{length ? `${watchTime(length)} of video` : "Video lessons"}</Included>
            <Included icon="notes">Notes linked to the moment in the video</Included>
            <Included icon="resume">Carry on from where you stopped</Included>
            <Included icon="phone">Watch on your phone or computer</Included>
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
              <span className="mt-0.5 block text-[16px] font-semibold underline-offset-4 group-hover:underline">{following.title}</span>
            </span>
            <Icon name="arrow" className="size-4 text-fg/60 transition-transform group-hover:translate-x-0.5" stroke={1.6} />
          </Link>
        )}
      </div>
    </div>
  );
}

function Included({ icon, children }: { icon: IconName; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3">
      <Icon name={icon} className="size-[18px] text-fg/60" />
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
      <ul className="mt-4 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-fg/80 marker:text-fg/40">
        {items.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </section>
  );
}

function Videos({ module: m, index }: { module: CourseModule; index: number }) {
  const { total, done, state } = moduleInfo(m);
  const { lesson: next } = nextLesson(m.lessons);
  const watchable = m.lessons.filter((l) => l.access === "watch");
  // The next one to watch, or the first again once everything is finished
  const main = next ?? watchable[0];
  const shown = main ?? m.lessons[0];
  const number = shown ? lessonNumber(index, m.lessons.indexOf(shown)) : "";
  const paid = m.lessons.some((l) => l.access === "locked");

  return (
    <section aria-labelledby="videos-h" className={`${card} flex flex-col overflow-hidden lg:sticky lg:top-20 lg:max-h-[calc(100svh-6rem)]`}>
      {shown && (
        <Link href={main ? main.href : "/billing"} className="on-dark group relative block aspect-video shrink-0 overflow-hidden bg-fg text-white lg:max-h-[26svh] lg:w-full">
          <Picture src={shown.thumbnailUrl ?? m.coverUrl} seed={shown.id} dark />
          <span className="absolute inset-0 bg-black/50 transition-colors group-hover:bg-black/40" aria-hidden />
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-5 text-center">
            <span className="grid size-14 place-items-center rounded-full bg-white text-fg transition-transform group-hover:scale-105">{main ? <PlayIcon className="ml-0.5 size-5" /> : <Icon name="lock" className="size-5" />}</span>
            <span className="text-[15px] font-semibold">
              {!main ? `Get the ${tierLabels[m.minTier]} plan` : !next ? "Watch again" : watchedPct(next) ? `Continue lesson ${number}` : `Start lesson ${number}`}
            </span>
          </span>
        </Link>
      )}
      <div className="shrink-0 border-b border-line px-5 py-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="videos-h" className="text-[15px] font-semibold">
            Videos in this module
          </h2>
          {total > 0 && <p className="shrink-0 text-[13px] text-muted">{state === "locked" ? `${total} ${total === 1 ? "video" : "videos"}` : `${done} of ${total}`}</p>}
        </div>
        {state !== "locked" && total > 0 && <Meter value={done / total} label="Module progress" className="mt-3 h-1.5" />}
        {paid && (
          <div className="mt-3 flex items-center justify-between gap-3">
            <Tag>{tierLabels[m.minTier]} plan</Tag>
            <Link href="/billing" className={button("primary", "sm")}>
              See plans
            </Link>
          </div>
        )}
      </div>
      {total ? (
        <ScrollToCurrent className="relative min-h-0 flex-1 overflow-y-auto">
          <ol className="py-1">
            {m.lessons.map((l, li) => (
              <VideoRow key={l.id} lesson={l} number={lessonNumber(index, li)} current={l === next ? "next" : undefined} />
            ))}
          </ol>
        </ScrollToCurrent>
      ) : (
        <p className="px-5 py-10 text-center text-[14px] text-muted">The videos for this module are on their way.</p>
      )}
    </section>
  );
}
