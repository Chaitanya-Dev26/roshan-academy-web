import { results } from "@/lib/content";
import SectionHeading from "@/components/ui/SectionHeading";

type T = (typeof results.testimonials)[number];

function Quote({ t }: { t: T }) {
  const initials = t.name
    .split(" ")
    .map((p) => p[0])
    .join("");
  return (
    <figure data-reveal className="flex flex-col justify-between gap-10 bg-bg p-6 transition-colors duration-300 hover:bg-surface md:p-7">
      <blockquote className="text-[15px] leading-relaxed text-fg/80">“{t.quote}”</blockquote>
      <figcaption className="flex items-center gap-3">
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-md border border-line bg-surface font-mono text-xs text-fg/70">
          {initials}
        </span>
        <span className="min-w-0 leading-tight">
          <span className="block text-sm font-medium">{t.name}</span>
          <span className="block text-xs text-muted">
            {t.tag} · {t.city}
          </span>
        </span>
      </figcaption>
    </figure>
  );
}

/** Ruled wall of student quotes */
export default function Results() {
  return (
    <section id="results" className="mx-auto max-w-[1600px] px-5 py-28 md:px-10 md:py-40">
      <SectionHeading number={results.number} label={results.label} heading={results.heading} />
      <div className="mt-16 grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 md:mt-24 lg:grid-cols-4">
        {results.testimonials.map((t) => (
          <Quote key={t.name} t={t} />
        ))}
      </div>
      <p className="mt-6 text-xs text-muted">{results.note}</p>
    </section>
  );
}
