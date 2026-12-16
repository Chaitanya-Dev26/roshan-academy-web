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
    <div role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="h-1 overflow-hidden rounded-full bg-white/[0.06]">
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

/** One lesson in a list: number / check / lock, title, length */
export function LessonRow({ lesson, index, current = false }: { lesson: CourseLesson; index: number; current?: boolean }) {
  const meta = lessonMeta(lesson);
  return (
    <li>
      <Link
        href={lesson.href}
        aria-current={current ? "page" : undefined}
        className={`flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-white/[0.03] ${current ? "bg-white/[0.05]" : ""}`}
      >
        <span
          className={`flex size-7 shrink-0 items-center justify-center rounded-full border font-mono text-[11px] ${
            lesson.completed ? "border-up/40 text-up" : lesson.access === "locked" ? "border-line text-muted" : "border-line text-fg/70"
          }`}
        >
          {lesson.completed ? <CheckIcon /> : lesson.access === "locked" ? <LockIcon className="size-3" /> : String(index + 1).padStart(2, "0")}
          <span className="sr-only">{lesson.completed ? "Completed" : lesson.access === "locked" ? "Locked" : ""}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block truncate text-[15px] ${lesson.access === "locked" ? "text-fg/55" : ""} ${current ? "font-medium" : ""}`}>{lesson.title}</span>
          {meta && <span className="mt-0.5 block text-xs text-muted">{meta}</span>}
        </span>
      </Link>
    </li>
  );
}

export function LearnSkeleton() {
  return (
    <div className="mx-auto max-w-[1400px] px-5 py-12 md:px-10 md:py-16" aria-hidden>
      <div className="h-12 w-72 max-w-full rounded-lg bg-white/[0.05]" />
      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="aspect-video rounded-2xl border border-line bg-white/[0.015]" />
        <div className="h-80 rounded-2xl border border-line bg-white/[0.015]" />
      </div>
    </div>
  );
}
