import Link from "next/link";
import { curriculum } from "@/lib/content";
import SectionHeading from "@/components/ui/SectionHeading";

/** "2h 10m" → minutes */
function minutes(d: string) {
  const h = /(\d+)h/.exec(d)?.[1] ?? "0";
  const m = /(\d+)m/.exec(d)?.[1] ?? "0";
  return Number(h) * 60 + Number(m);
}

const cols = "md:grid-cols-[3.5rem_minmax(0,1fr)_minmax(0,1.15fr)_5.5rem_5.5rem]";

/** The course as a ruled table of contents: one row per module, totals at the foot. */
export default function Curriculum() {
  const { modules } = curriculum;
  const lessons = modules.reduce((n, m) => n + m.lessons, 0);
  const total = modules.reduce((n, m) => n + minutes(m.duration), 0);

  return (
    <section id="curriculum" className="mx-auto max-w-[1600px] px-5 py-28 md:px-10 md:py-40">
      <SectionHeading number={curriculum.number} label={curriculum.label} heading={curriculum.heading} aside={curriculum.intro} />

      <div className="mt-16 md:mt-24">
        <div aria-hidden className={`hidden gap-6 border-b border-line pb-3 text-xs text-muted md:grid ${cols}`}>
          <span>Module</span>
          <span />
          <span>What you learn</span>
          <span className="text-right">Lessons</span>
          <span className="text-right">Length</span>
        </div>

        <ol>
          {modules.map((m) => (
            <li
              key={m.n}
              data-reveal
              className={`group relative grid gap-x-6 gap-y-3 border-b border-line py-6 transition-colors duration-300 hover:bg-surface md:items-baseline md:py-8 ${cols}`}
            >
              <span aria-hidden className="absolute inset-y-0 left-0 w-px origin-top scale-y-0 bg-accent transition-transform duration-500 group-hover:scale-y-100" />
              <span className="font-mono text-sm tabular-nums text-muted transition-colors duration-300 group-hover:text-accent-soft md:pl-4">
                {Number(m.n)}
              </span>
              <h3 className="text-[clamp(1.5rem,2.4vw,2.1rem)] font-semibold leading-tight tracking-[-0.035em]">{m.title}</h3>
              <div>
                <p className="text-[15px] leading-relaxed text-fg/65">{m.desc}</p>
                <p className="mt-2 text-[13px] text-muted">{m.topics.join(" · ")}</p>
              </div>
              <p className="font-mono text-sm tabular-nums text-fg/80 md:text-right">
                {m.lessons}
                <span className="text-muted md:hidden"> lessons · {m.duration}</span>
              </p>
              <p className="hidden font-mono text-sm tabular-nums text-fg/80 md:block md:pr-4 md:text-right">{m.duration}</p>
            </li>
          ))}
        </ol>

        <div className={`grid gap-x-6 gap-y-3 pt-5 text-sm md:items-baseline ${cols}`}>
          <span className="hidden md:block" />
          <span className="font-medium">
            {modules.length} modules
          </span>
          <Link href="#pricing" className="text-fg/60 underline decoration-line-strong underline-offset-4 transition-colors hover:text-fg hover:decoration-fg max-md:order-last">
            See what each plan includes
          </Link>
          <span className="font-mono tabular-nums md:text-right">
            {lessons}
            <span className="text-muted md:hidden"> lessons · {Math.floor(total / 60)}h {total % 60}m</span>
          </span>
          <span className="hidden font-mono tabular-nums md:block md:pr-4 md:text-right">
            {Math.floor(total / 60)}h {String(total % 60).padStart(2, "0")}m
          </span>
        </div>
      </div>
    </section>
  );
}
