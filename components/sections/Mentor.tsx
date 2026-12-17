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
        <figure data-reveal data-glow className="relative overflow-hidden rounded-lg border border-line bg-surface">
          <div className="grid-lines relative aspect-[4/5]">
            <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_50%_40%,rgba(47,91,255,0.12),transparent_70%)]" />
            <span aria-hidden className="absolute inset-0 grid place-items-center text-[clamp(7rem,14vw,13rem)] font-semibold leading-none tracking-[-0.06em] text-fg/[0.07]">
              {mentor.name.charAt(0)}
            </span>
            <span className="absolute right-4 top-4 text-xs text-muted">Portrait</span>
          </div>
          <figcaption className="flex items-baseline justify-between gap-4 border-t border-line px-5 py-4">
            <span className="font-medium">{mentor.name}</span>
            <span className="text-sm text-muted">{mentor.role}</span>
          </figcaption>
        </figure>

        <div className="flex flex-col justify-between gap-14">
          <ScrollHighlightText
            text={mentor.paragraph}
            className="text-[clamp(1.4rem,2.6vw,2.4rem)] font-medium leading-[1.25] tracking-[-0.025em]"
          />

          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line lg:grid-cols-4">
            {mentor.stats.map((s) => (
              <div key={s.label} data-reveal className="flex flex-col bg-bg p-5 md:p-6">
                <dt className="order-2 mt-2 text-sm text-muted">{s.label}</dt>
                <dd className="font-mono text-[clamp(1.6rem,2.4vw,2.25rem)] font-medium leading-none tracking-[-0.04em] tabular-nums">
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
