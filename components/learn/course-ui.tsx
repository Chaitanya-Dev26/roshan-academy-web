import Link from "next/link";
import type { CourseLesson, CourseModule } from "@/lib/course";
import { tierLabels, watchTime } from "@/lib/course-meta";
import { Icon, PlayIcon } from "@/components/kit/icons";
import { Picture } from "./Art";

/** Lessons and modules as students see them (server components) */

/** "2.3": module 2, lesson 3 */
export const lessonNumber = (moduleIndex: number, lessonIndex: number) => `${moduleIndex + 1}.${lessonIndex + 1}`;

/** How much of a lesson has been watched, 0 to 100 (0 once it's finished) */
export const watchedPct = (l: CourseLesson) => (l.durationSec && l.positionSec && !l.completed ? Math.min(99, Math.round((l.positionSec / l.durationSec) * 100)) : 0);

/** The lesson to carry on with: the last one started and not finished, otherwise the first one not done yet */
export function nextLesson(lessons: CourseLesson[]) {
  const open = lessons.filter((l) => l.access === "watch" && !l.completed);
  const started = open.filter((l) => l.positionSec > 0 && l.watchedAt).sort((a, b) => b.watchedAt!.getTime() - a.watchedAt!.getTime());
  return { lesson: started[0] ?? open[0], started };
}

export function moduleInfo(m: CourseModule) {
  const total = m.lessons.length;
  const done = m.lessons.filter((l) => l.completed).length;
  const length = m.lessons.reduce((s, l) => s + (l.durationSec ?? 0), 0);
  const state: "locked" | "done" | "progress" | "new" | "empty" =
    total === 0 ? "empty" : done === total ? "done" : m.lessons.every((l) => l.access === "locked") ? "locked" : done > 0 || m.lessons.some((l) => l.positionSec > 0) ? "progress" : "new";
  return { total, done, length, state };
}

/** The round mark in front of a lesson: finished (solid), playing, started (half ring), locked, or not started */
export function LessonMark({ lesson: l, current = false }: { lesson: CourseLesson; current?: boolean }) {
  const base = "grid size-7 shrink-0 place-items-center rounded-full";
  if (l.completed)
    return (
      <span className={`${base} bg-fg text-white`}>
        <Icon name="check" className="size-3.5" stroke={2} />
        <span className="sr-only">Finished</span>
      </span>
    );
  if (l.access === "locked")
    return (
      <span className={`${base} text-fg/50`}>
        <Icon name="lock" />
        <span className="sr-only">Locked</span>
      </span>
    );
  const pct = watchedPct(l) / 100;
  const c = 2 * Math.PI * 12.5;
  return (
    <span className={`${base} relative ${current ? "text-fg" : "text-fg/60"}`}>
      <svg viewBox="0 0 28 28" fill="none" stroke="currentColor" className="absolute inset-0 size-full -rotate-90" aria-hidden>
        <circle cx="14" cy="14" r="12.5" strokeWidth={current ? 2 : 1.4} strokeOpacity={current && !pct ? 1 : 0.35} />
        {pct > 0 && <circle cx="14" cy="14" r="12.5" strokeWidth="2" strokeDasharray={`${pct * c} ${c}`} />}
      </svg>
      <PlayIcon className="ml-px size-2.5" />
      {current && <span className="sr-only">Current lesson</span>}
    </span>
  );
}

/** One video in the list beside the player or on a module's page */
export function VideoRow({
  lesson: l,
  number,
  current,
  picture = false,
}: {
  lesson: CourseLesson;
  number: string;
  /** "playing" in the player, "next" for the video to continue with on a module's page */
  current?: "playing" | "next";
  /** With its small picture (a drawing when it has none) */
  picture?: boolean;
}) {
  const pct = watchedPct(l);
  const meta = [
    l.videoStatus !== "ready" ? "Coming soon" : l.durationSec ? watchTime(l.durationSec) : null,
    pct > 0 ? `${pct}% watched` : null,
    l.isFreePreview ? "Free preview" : null,
  ].filter(Boolean);
  return (
    <li>
      <Link
        href={l.href}
        aria-current={current === "playing" ? "page" : undefined}
        data-current={current ? "" : undefined}
        className={`group relative flex items-start gap-3 px-5 py-3 transition-colors ${current ? "bg-surface-2" : "hover:bg-surface-2/60"}`}
      >
        {current && <span className="absolute inset-y-0 left-0 w-[3px] bg-fg" aria-hidden />}
        <LessonMark lesson={l} current={Boolean(current)} />
        {picture && (
          <span className={`relative block aspect-video w-[72px] shrink-0 overflow-hidden rounded-md ${l.access === "locked" ? "opacity-60" : ""}`}>
            <Picture src={l.thumbnailSmallUrl} seed={l.id} />
          </span>
        )}
        <span className="min-w-0 flex-1 pt-0.5">
          <span className={`block break-words text-[14px] leading-snug underline-offset-4 group-hover:underline ${current ? "font-semibold" : "font-medium"} ${l.access === "locked" ? "text-fg/65" : ""}`}>
            <span className="mr-0.5 font-normal text-muted">{number} </span>
            {l.title}
          </span>
          {meta.length > 0 && <span className="mt-1 block text-[13px] text-muted">{meta.join(" · ")}</span>}
        </span>
      </Link>
    </li>
  );
}

/** Course content beside the player: every module as a fold-out section. The current one starts open. */
export function CourseContents({ modules, currentId }: { modules: CourseModule[]; currentId: string }) {
  return (
    <ol>
      {modules.map((m, mi) => {
        const { total, done, length, state } = moduleInfo(m);
        return (
          <li key={m.id} className="border-b border-line">
            <details open={m.lessons.some((l) => l.id === currentId)} className="group/mod">
              <summary className="flex cursor-pointer list-none items-start gap-3 px-5 py-4 transition-colors hover:bg-surface-2/60 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold leading-snug">
                    {mi + 1}. {m.title}
                  </span>
                  <span className="mt-1 block text-[13px] text-muted">
                    {state === "locked" ? `${tierLabels[m.minTier]} plan · ${total} lessons` : total ? `${done} of ${total} finished` : "Coming soon"}
                    {length > 0 && ` · ${watchTime(length)}`}
                  </span>
                </span>
                <Icon name="down" className="mt-0.5 size-4 text-fg/50 transition-transform group-open/mod:rotate-180" stroke={1.6} />
              </summary>
              <ol className="border-t border-line">
                {m.lessons.map((l, li) => (
                  <VideoRow key={l.id} lesson={l} number={lessonNumber(mi, li)} current={l.id === currentId ? "playing" : undefined} />
                ))}
              </ol>
            </details>
          </li>
        );
      })}
    </ol>
  );
}

/** A thin ring with something inside: the share of a module or of the course that's finished */
export function Ring({ value, className = "size-9 text-[13px]", children }: { value: number; className?: string; children: React.ReactNode }) {
  const c = 2 * Math.PI * 16;
  return (
    <span className={`relative grid shrink-0 place-items-center font-semibold ${className}`}>
      <svg viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="2.5" className="absolute inset-0 size-full -rotate-90" aria-hidden>
        <circle cx="18" cy="18" r="16" strokeOpacity="0.15" />
        {value > 0 && <circle cx="18" cy="18" r="16" strokeLinecap="round" strokeDasharray={`${value * c} ${c}`} />}
      </svg>
      {children}
    </span>
  );
}
