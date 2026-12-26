import type { CourseLesson } from "@/lib/course";
import { Check, Lock, PlayIcon } from "@/components/dashboard/DashboardUI";

/** The round status mark in front of a lesson: done, playing now, locked, started or not started */
export function LessonStatus({
  lesson,
  current = false,
}: {
  lesson: CourseLesson;
  current?: boolean;
}) {
  if (lesson.completed)
    return (
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-up/12 text-up">
        <Check className="size-3.5" />
        <span className="sr-only">Completed</span>
      </span>
    );
  if (lesson.access === "locked")
    return (
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-surface-2 text-fg/40">
        <Lock className="size-3.5" />
        <span className="sr-only">Locked</span>
      </span>
    );
  if (current)
    return (
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent text-white">
        <PlayIcon className="ml-px size-3" />
        <span className="sr-only">Current lesson</span>
      </span>
    );
  return (
    <span
      className={`grid size-7 shrink-0 place-items-center rounded-full border ${lesson.positionSec > 0 ? "border-accent/50 text-accent" : "border-line-strong text-fg/35"}`}
    >
      <PlayIcon className="ml-px size-2.5" />
    </span>
  );
}
