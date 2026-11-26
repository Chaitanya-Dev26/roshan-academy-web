import Link from "next/link";
import { finalCta } from "@/lib/content";
import GlowGrid from "@/components/ui/GlowGrid";
import SplitPillButton from "@/components/ui/SplitPillButton";

export default function FinalCTA() {
  const h = finalCta.heading;
  return (
    <section className="relative overflow-hidden border-t border-line">
      <GlowGrid cell={84} radius={260} />
      <div className="relative mx-auto flex min-h-[88svh] max-w-[1600px] flex-col items-center justify-center px-5 py-28 text-center md:px-10">
        <p data-reveal className="mb-8 font-mono text-[11px] uppercase tracking-[0.25em] text-muted">
          ( {finalCta.label} )
        </p>
        <h2
          data-reveal
          className="text-[clamp(3rem,9vw,9.5rem)] font-semibold uppercase leading-[0.95] tracking-[-0.045em]"
        >
          <span className="text-muted">{h.pre}</span>{" "}
          <span className="font-serif font-normal normal-case italic tracking-[-0.02em] text-fg">{h.accent}</span>
          <br />
          <span>{h.post}</span>
        </h2>
        <p data-reveal className="mt-8 max-w-md text-[15px] leading-relaxed text-fg/65">
          {finalCta.body}
        </p>
        <div data-reveal className="mt-10 flex flex-wrap items-center justify-center gap-5">
          <SplitPillButton href={finalCta.cta.href} label={finalCta.cta.label} />
          <Link href={finalCta.secondary.href} className="text-sm text-fg/70 underline-offset-4 transition-colors hover:text-fg hover:underline">
            {finalCta.secondary.label}
          </Link>
        </div>
      </div>
    </section>
  );
}
