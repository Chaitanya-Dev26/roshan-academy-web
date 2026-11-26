import { results } from "@/lib/content";
import SectionHeading from "@/components/ui/SectionHeading";

type T = (typeof results.testimonials)[number];

function Card({ t }: { t: T }) {
  return (
    <figure
      data-glow
      className="flex w-[300px] shrink-0 flex-col justify-between gap-8 rounded-2xl border border-line bg-white/[0.015] p-6 md:w-[380px] md:p-7"
    >
      <blockquote className="text-[17px] leading-relaxed text-fg/85">“{t.quote}”</blockquote>
      <figcaption className="flex items-center justify-between gap-4">
        <span className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-full border border-line font-mono text-xs text-fg/70">
            {t.name
              .split(" ")
              .map((p) => p[0])
              .join("")}
          </span>
          <span className="leading-tight">
            <span className="block text-sm font-medium">{t.name}</span>
            <span className="block text-xs text-muted">{t.city}</span>
          </span>
        </span>
        <span className="rounded-full border border-line px-3 py-1 font-mono text-[10px] uppercase tracking-[0.15em] text-accent-soft">
          {t.tag}
        </span>
      </figcaption>
    </figure>
  );
}

function Row({ items, reverse = false }: { items: T[]; reverse?: boolean }) {
  const doubled = [...items, ...items];
  return (
    <div className="overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]">
      <div
        className={`flex w-max gap-4 hover:[animation-play-state:paused] motion-reduce:animate-none ${
          reverse ? "animate-[marquee-reverse_70s_linear_infinite]" : "animate-[marquee_70s_linear_infinite]"
        }`}
      >
        {doubled.map((t, i) => (
          <div key={`${t.name}-${i}`} aria-hidden={i >= items.length} className="flex">
            <Card t={t} />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Results() {
  const list = results.testimonials;
  const half = Math.ceil(list.length / 2);
  return (
    <section id="results" className="border-t border-line py-28 md:py-40">
      <div className="mx-auto max-w-[1600px] px-5 md:px-10">
        <SectionHeading number={results.number} label={results.label} heading={results.heading} />
      </div>
      <div className="mt-16 flex flex-col gap-4 md:mt-24">
        <Row items={list.slice(0, half)} />
        <Row items={list.slice(half)} reverse />
      </div>
      <p className="mx-auto mt-10 max-w-[1600px] px-5 text-xs text-muted md:px-10">{results.note}</p>
    </section>
  );
}
