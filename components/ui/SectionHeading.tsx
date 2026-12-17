import type { Heading } from "@/lib/content";

type Props = {
  number: string;
  label: string;
  heading: Heading;
  aside?: React.ReactNode;
  className?: string;
};

/** Textbook section heading: "1  About the mentor" over a large two-tone headline. */
export default function SectionHeading({ number, label, heading, aside, className = "" }: Props) {
  return (
    <div className={`grid gap-6 border-t border-line pt-6 md:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)] md:gap-10 ${className}`}>
      <p data-reveal className="flex items-baseline gap-3 text-sm text-muted">
        <span className="font-mono tabular-nums text-fg">{number}</span>
        {label}
      </p>
      <div className={`grid gap-6 lg:items-end ${aside ? "lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]" : ""}`}>
        <h2 data-reveal className="max-w-[18ch] text-[clamp(2.25rem,4.6vw,4.25rem)] font-semibold leading-[1] tracking-[-0.045em] text-balance">
          {heading.strong} <span className="text-fg/40">{heading.soft}</span>
        </h2>
        {aside && (
          <div data-reveal className="max-w-sm text-[15px] leading-relaxed text-fg/60">
            {aside}
          </div>
        )}
      </div>
    </div>
  );
}
