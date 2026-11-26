import { mentor } from "@/lib/content";
import SectionHeading from "@/components/ui/SectionHeading";
import ScrollHighlightText from "@/components/ui/ScrollHighlightText";
import Counter from "@/components/ui/Counter";

export default function Mentor() {
  return (
    <section id="about" className="mx-auto max-w-[1600px] px-5 py-28 md:px-10 md:py-40">
      <SectionHeading number={mentor.number} label={mentor.label} heading={mentor.heading} />

      <div className="mt-16 grid gap-10 md:mt-24 md:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)] md:gap-10">
        {/* Portrait placeholder: swap for the mentor's photo */}
        <figure
          data-reveal
          data-glow
          className="grid-lines relative aspect-[4/5] overflow-hidden rounded-2xl border border-line bg-white/[0.015]"
        >
          <div
            aria-hidden
            className="absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_50%_40%,rgba(47,91,255,0.14),transparent_70%)]"
          />
          <span
            aria-hidden
            className="absolute inset-0 grid place-items-center font-serif text-[clamp(8rem,16vw,15rem)] italic leading-none text-fg/10"
          >
            {mentor.name.charAt(0)}
          </span>
          <span className="absolute right-4 top-4 font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
            Portrait
          </span>
          <figcaption className="absolute inset-x-0 bottom-0 flex items-end justify-between border-t border-line bg-bg/70 p-5 backdrop-blur-sm">
            <div>
              <p className="text-lg font-medium">{mentor.name}</p>
              <p className="font-serif text-base italic text-muted">{mentor.role}</p>
            </div>
          </figcaption>
        </figure>

        <div className="flex flex-col justify-between gap-14">
          <ScrollHighlightText
            text={mentor.paragraph}
            className="text-[clamp(1.4rem,2.6vw,2.4rem)] font-medium leading-[1.25] tracking-[-0.02em]"
          />

          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {mentor.stats.map((s) => (
              <div key={s.label} data-reveal data-glow className="flex flex-col rounded-2xl border border-line bg-white/[0.015] p-5 md:p-6">
                <dt className="order-2 mt-2 text-sm text-muted">{s.label}</dt>
                <dd className="text-[clamp(1.8rem,2.7vw,2.6rem)] font-semibold leading-none tracking-[-0.04em]">
                  <Counter value={s.value} decimals={s.decimals} suffix={s.suffix} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
