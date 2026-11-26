import type { Heading } from "@/lib/content";

type Props = {
  number: string;
  label: string;
  heading: Heading;
  aside?: string;
  className?: string;
};

/** InvestUp-style numbered section heading: ( 01 ) · label · sans + italic serif accent. */
export default function SectionHeading({ number, label, heading, aside, className = "" }: Props) {
  return (
    <div className={`grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)] md:gap-10 ${className}`}>
      <p data-reveal className="font-serif text-4xl italic leading-none text-fg/90 md:text-5xl">
        ( {number} )
      </p>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:items-end">
        <div>
          <p data-reveal className="mb-5 text-sm text-accent-soft">
            {label}
          </p>
          <h2
            data-reveal
            className="text-[clamp(2.4rem,5.2vw,5rem)] font-semibold leading-[0.95] tracking-[-0.04em]"
          >
            {heading.pre}{" "}
            <span className="font-serif font-normal italic tracking-[-0.01em]">{heading.accent}</span>
            {heading.post ? ` ${heading.post}` : ""}
          </h2>
        </div>
        {aside && (
          <p data-reveal className="max-w-sm text-[15px] leading-relaxed text-fg/60">
            {aside}
          </p>
        )}
      </div>
    </div>
  );
}
