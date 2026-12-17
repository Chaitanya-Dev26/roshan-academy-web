import Link from "next/link";
import type { Access } from "@/lib/access-rules";
import type { CourseLesson } from "@/lib/course";
import { dateFmt, formatDuration, tierLabels } from "@/lib/course-meta";

/** Shared pieces for the student pages (server components). */

export { dateFmt };

export function LockIcon({ className = "size-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className={className} aria-hidden>
      <rect x="3" y="7" width="10" height="7" rx="1.5" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
    </svg>
  );
}

export function CheckIcon({ className = "size-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" className={className} aria-hidden>
      <path d="m3.5 8.5 3 3 6-7" />
    </svg>
  );
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="h-1 overflow-hidden rounded-full bg-surface-2">
      <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
    </div>
  );
}

/** "Pro plan · until 16 Jan 2027", "No active plan" */
export function planSummary(access: Access) {
  if (!access.tier) return { title: "No active plan", detail: "Free-preview lessons only." };
  const name = `${tierLabels[access.tier]} plan`;
  if (!access.until) return { title: name, detail: access.provider === "manual" ? "Access given by Roshan, no end date." : "Active." };
  const date = dateFmt.format(access.until);
  return { title: name, detail: access.endsAtPeriodEnd || access.provider === "manual" ? `Access until ${date}.` : `Renews on ${date}.` };
}

function lessonMeta(l: CourseLesson) {
  return [
    l.videoStatus === "ready" && l.durationSec ? formatDuration(l.durationSec) : null,
    l.videoStatus !== "ready" ? "Coming soon" : null,
    l.isFreePreview ? "Free preview" : null,
    !l.published ? "Draft" : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** "2.3": module 2, lesson 3 */
export const lessonNumber = (moduleIndex: number, lessonIndex: number) => `${moduleIndex + 1}.${lessonIndex + 1}`;

/** One lesson in a list: status, "2.3", title, length */
export function LessonRow({ lesson, number, current = false, compact = false }: { lesson: CourseLesson; number: string; current?: boolean; /** Length under the title (narrow sidebars) */ compact?: boolean }) {
  const meta = lessonMeta(lesson);
  return (
    <li>
      <Link
        href={lesson.href}
        aria-current={current ? "page" : undefined}
        className={`flex items-center gap-3.5 px-4 py-3 transition-colors hover:bg-surface-2/60 ${current ? "bg-surface-2" : ""}`}
      >
        <span
          className={`flex size-5 shrink-0 items-center justify-center rounded-full border ${
            lesson.completed ? "border-up/50 bg-up/10 text-up" : lesson.access === "locked" ? "border-transparent text-muted" : "border-line-strong text-transparent"
          }`}
        >
          {lesson.completed ? <CheckIcon className="size-3" /> : lesson.access === "locked" ? <LockIcon className="size-3.5" /> : null}
          <span className="sr-only">{lesson.completed ? "Completed" : lesson.access === "locked" ? "Locked" : ""}</span>
        </span>
        <span className="w-8 shrink-0 font-mono text-xs tabular-nums text-muted">{number}</span>
        <span className="min-w-0 flex-1">
          <span className={`block truncate text-sm ${lesson.access === "locked" ? "text-fg/55" : ""} ${current ? "font-medium" : ""}`}>{lesson.title}</span>
          {meta && <span className={`mt-0.5 block text-xs text-muted ${compact ? "" : "sm:hidden"}`}>{meta}</span>}
        </span>
        {meta && !compact && <span className="hidden shrink-0 text-xs text-muted sm:block">{meta}</span>}
      </Link>
    </li>
  );
}

export function LearnSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1160px] px-5 py-8 md:px-8 lg:py-10" aria-hidden>
      <div className="h-7 w-56 max-w-full rounded-md bg-surface-2" />
      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="aspect-video rounded-lg border border-line bg-surface" />
        <div className="h-80 rounded-lg border border-line bg-surface" />
      </div>
    </div>
  );
}
