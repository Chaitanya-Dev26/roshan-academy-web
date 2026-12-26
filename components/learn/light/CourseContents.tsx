import type { CourseModule } from "@/lib/course";
import { tierLabels } from "@/lib/course-meta";
import { lessonNumber } from "@/components/learn/LearnUI";
import VideoRow from "./VideoRow";
import { hours } from "./time";

/** Course content beside the player: every module as a fold-out section with its videos. The current one starts open. */
export default function CourseContents({ modules, currentId }: { modules: CourseModule[]; currentId: string }) {
  return (
    <ol>
      {modules.map((m, mi) => {
        const total = m.lessons.length;
        const done = m.lessons.filter((l) => l.completed).length;
        const locked = total > 0 && m.lessons.every((l) => l.access === "locked");
        const length = m.lessons.reduce((s, l) => s + (l.durationSec ?? 0), 0);
        return (
          <li key={m.id} className="border-b border-line">
            <details open={m.lessons.some((l) => l.id === currentId)} className="group/mod">
              <summary className="flex cursor-pointer list-none items-start gap-3 bg-[#f8f9fb] px-5 py-4 transition-colors hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold leading-snug">
                    Module {mi + 1}: {m.title}
                  </span>
                  <span className="mt-1 block text-[12px] text-muted">
                    {locked ? `${tierLabels[m.minTier]} plan · ${total} lessons` : total ? `${done} of ${total} done` : "Coming soon"}
                    {length > 0 && ` · ${hours(length)}`}
                  </span>
                </span>
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" className="mt-1 size-4 shrink-0 text-fg/50 transition-transform group-open/mod:rotate-180" aria-hidden>
                  <path d="m4 6 4 4 4-4" />
                </svg>
              </summary>
              <ol className="py-1">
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
