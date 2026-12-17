import { curriculum } from "@/lib/content";
import Reveal from "./Reveal";
import SectionHead from "./SectionHead";
import ModuleVisual from "./ModuleVisuals";
import { btnSecondary, container } from "./ui";

// Bento spans on large screens (6-column grid)
const spans = ["lg:col-span-2", "lg:col-span-4", "lg:col-span-3", "lg:col-span-3", "lg:col-span-2", "lg:col-span-4"];

function totalTime() {
  const mins = curriculum.modules.reduce((sum, m) => {
    const [, h = "0", min = "0"] = m.duration.match(/(?:(\d+)h)?\s*(?:(\d+)m)?/) ?? [];
    return sum + Number(h) * 60 + Number(min);
  }, 0);
  return `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, "0")}m`;
}

/** Section 5: the six modules as a bento grid, each with a small picture of what it teaches */
export default function Curriculum() {
  const lessons = curriculum.modules.reduce((n, m) => n + m.lessons, 0);

  return (
    <Reveal as="section" id="curriculum" className={`${container} scroll-mt-16 py-10 md:py-14`}>
      <SectionHead id="curriculum-title" title={curriculum.heading.strong} accent={curriculum.heading.soft} sub={curriculum.intro} />

      <ol aria-labelledby="curriculum-title" className="mt-12 grid gap-4 md:mt-14 md:grid-cols-2 lg:grid-cols-6">
        {curriculum.modules.map((m, i) => {
          return (
            <li
              key={m.n}
              className={`rv flex flex-col rounded-3xl border border-line bg-white p-3 shadow-[0_1px_2px_rgba(16,24,40,0.04)] ${spans[i]}`}
              style={{ ["--d" as string]: `${0.1 + i * 0.07}s` }}
            >
              <ModuleVisual index={i} />
              <div className="flex flex-1 flex-col px-3 pb-3 pt-5">
                <p className="text-[13px] font-medium text-accent">Module {Number(m.n)}</p>
                <h3 className="v2-display mt-1 text-[22px] font-medium leading-tight">{m.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-muted">{m.desc}</p>
                <p className="mt-auto flex gap-2 pt-5 text-[13px] text-fg/70">
                  <span className="rounded-full bg-surface-2 px-2.5 py-1 tabular-nums">{m.lessons} lessons</span>
                  <span className="rounded-full bg-surface-2 px-2.5 py-1 tabular-nums">{m.duration}</span>
                </p>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="rv mt-4 flex flex-col items-center justify-between gap-4 rounded-3xl border border-line bg-white px-6 py-5 sm:flex-row [--d:0.5s]">
        <p className="text-center text-[15px] text-muted sm:text-left">
          <span className="font-semibold text-fg tabular-nums">{lessons} lessons</span> ·{" "}
          <span className="font-semibold text-fg tabular-nums">{totalTime()}</span> of video · notes and downloads in every lesson
        </p>
        <a href="#pricing" className={`${btnSecondary} h-11`}>
          See plans
        </a>
      </div>
    </Reveal>
  );
}
