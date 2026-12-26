import Link from "next/link";
import type { CourseLesson } from "@/lib/course";
import { LessonStatus } from "./LessonItem";
import { hours } from "./time";

/** One video in the list beside the player or on a module's page: status, number and title, length underneath */
export default function VideoRow({
  lesson: l,
  number,
  current,
}: {
  lesson: CourseLesson;
  number: string;
  /** "playing" in the player, "next" for the video to continue with on a module's page */
  current?: "playing" | "next";
}) {
  const pct = l.durationSec && l.positionSec && !l.completed ? Math.round((l.positionSec / l.durationSec) * 100) : 0;
  const meta = [
    l.videoStatus !== "ready" ? "Coming soon" : l.durationSec ? hours(l.durationSec) : null,
    pct > 0 ? `${pct}% watched` : null,
    l.isFreePreview ? "Free preview" : null,
    l.published ? null : "Draft",
  ].filter(Boolean);
  return (
    <li>
      <Link
        href={l.href}
        aria-current={current === "playing" ? "page" : undefined}
        data-current={current ? "" : undefined}
        className={`group flex items-start gap-3.5 px-5 py-3 transition-colors ${current ? "bg-accent/[0.07]" : "hover:bg-surface-2/70"}`}
      >
        <LessonStatus lesson={l} current={Boolean(current)} />
        <span className="min-w-0 flex-1 pt-0.5">
          <span className={`block text-[14px] leading-snug ${current ? "font-semibold" : "font-medium"} ${l.access === "locked" ? "text-fg/60" : "group-hover:text-accent"}`}>
            <span className="mr-1.5 font-normal text-muted">{number}</span>
            {l.title}
          </span>
          {meta.length > 0 && <span className="mt-1 block text-[12px] text-muted">{meta.join(" · ")}</span>}
        </span>
      </Link>
    </li>
  );
}
