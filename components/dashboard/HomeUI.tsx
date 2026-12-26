import Link from "next/link";
import type { CourseLesson, CourseModule } from "@/lib/course";
import { tierLabels } from "@/lib/course-meta";
import { Check, Lock, Ring, card } from "./DashboardUI";

/** Sections of the student dashboard (server components) */

const heading = "text-[15px] font-semibold leading-tight";
const quietLink = "text-[13px] font-medium text-accent hover:underline";

/** Every module as one path: side by side on wide screens, top to bottom on phones */
export function CoursePath({ modules, currentId }: { modules: CourseModule[]; currentId?: string }) {
  const lessons = modules.flatMap((m) => m.lessons);
  return (
    <section aria-labelledby="path-h" className={`${card} p-5 sm:p-6`}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="path-h" className={heading}>
          Your course
        </h2>
        <p className="text-[13px] text-muted">
          <span className="font-semibold text-fg">{lessons.filter((l) => l.completed).length}</span> of {lessons.length} lessons done
        </p>
      </div>
      <ol className="scroll-quiet mt-5 md:grid md:auto-cols-[minmax(108px,1fr)] md:grid-flow-col md:overflow-x-auto">
        {modules.map((m, i) => {
          const total = m.lessons.length;
          const finished = m.lessons.filter((l) => l.completed).length;
          const done = total > 0 && finished === total;
          const locked = total > 0 && !done && m.lessons.every((l) => l.access === "locked");
          const current = m.id === currentId;
          const last = i === modules.length - 1;
          return (
            <li key={m.id} className="flex gap-3.5 md:block">
              <span className="flex flex-col items-center md:flex-row" aria-hidden>
                {done ? (
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-up/12 text-up">
                    <Check />
                  </span>
                ) : locked ? (
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 text-fg/45">
                    <Lock />
                  </span>
                ) : finished > 0 || current ? (
                  <Ring value={total ? finished / total : 0}>{i + 1}</Ring>
                ) : (
                  <span className="grid size-9 shrink-0 place-items-center rounded-full border border-line-strong text-[13px] font-medium text-muted">{i + 1}</span>
                )}
                {!last && <span className={`my-1.5 w-0.5 flex-1 rounded-full md:mx-2 md:my-0 md:h-0.5 md:w-auto ${done ? "bg-up/35" : "bg-surface-2"}`} />}
              </span>
              <Link href={`/learn/${m.slug}`} className={`group block min-w-0 md:pb-0 md:pr-3 md:pt-3 ${last ? "" : "pb-5"}`}>
                <span className={`block text-[14px] leading-snug group-hover:text-accent ${current ? "font-semibold" : "font-medium"} ${locked ? "text-fg/60" : ""}`}>
                  <span className="sr-only">Module {i + 1}: </span>
                  {m.title}
                </span>
                <span className="mt-0.5 block text-[12px] text-muted">
                  {locked ? `${tierLabels[m.minTier]} plan` : done ? "Completed" : total ? `${finished} of ${total} lessons` : "Coming soon"}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export type UpNextItem = { lesson: CourseLesson; number: string; time: string; pct: number; plan: string | null };

/** The next few lessons as compact rows */
export function UpNext({ items }: { items: UpNextItem[] }) {
  return (
    <section aria-labelledby="next-h" className={`${card} overflow-hidden`}>
      <div className="flex items-baseline justify-between gap-4 px-5 pb-3 pt-5 sm:px-6">
        <h2 id="next-h" className={heading}>
          Up next
        </h2>
        <Link href="/learn" className={quietLink}>
          All lessons
        </Link>
      </div>
      <ul className="divide-y divide-line border-t border-line">
        {items.map(({ lesson: l, number, time, pct, plan }) => (
          <li key={l.id}>
            <Link href={plan ? "/billing" : l.href} className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-surface-2/60 sm:px-6">
              <span className="w-9 shrink-0 text-[14px] text-muted">
                <span className="sr-only">Lesson </span>
                {number}
              </span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-[15px] font-medium leading-snug group-hover:text-accent sm:line-clamp-1">{l.title}</span>
                <span className="mt-0.5 block truncate text-[13px] text-muted">{l.moduleTitle}</span>
              </span>
              <span className="shrink-0 text-right text-[13px] text-muted">
                {plan ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="size-3.5" /> {plan} plan
                  </span>
                ) : (
                  time
                )}
                {pct > 0 && (
                  <span className="mt-1.5 block h-1 w-20 overflow-hidden rounded-full bg-surface-2">
                    <span className="block h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
                  </span>
                )}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** This week: a marker for each day a lesson was finished */
export function WeekCard({ days, lastWeek }: { days: { name: string; count: number; today: boolean; future: boolean }[]; lastWeek: number }) {
  const total = days.reduce((s, d) => s + d.count, 0);
  return (
    <section aria-labelledby="week-h" className={`${card} p-5 sm:p-6`}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="week-h" className={heading}>
          This week
        </h2>
        <Link href="/progress" className={quietLink}>
          My progress
        </Link>
      </div>
      <p className="mt-1.5 text-[14px] text-muted">
        {total === 0 ? "Finish a lesson to mark today." : `${total} ${total === 1 ? "lesson" : "lessons"} finished, ${lastWeek} last week`}
      </p>
      <ol className="mt-5 grid grid-cols-7 gap-1.5">
        {days.map((d) => (
          <li key={d.name} className="flex flex-col items-center gap-1.5">
            <span
              aria-hidden
              className={`grid size-7 place-items-center rounded-full ${
                d.count ? "bg-accent text-white" : d.today ? "border-2 border-accent/50" : d.future ? "border border-line" : "bg-surface-2"
              }`}
            >
              {d.count > 0 && <Check className="size-3.5" />}
            </span>
            <span aria-hidden className={`text-[12px] ${d.today ? "font-semibold text-fg" : "text-muted"}`}>
              {d.name[0]}
            </span>
            <span className="sr-only">
              {d.name}: {d.count} finished
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
