import { finalCta } from "@/lib/content";
import GlowGrid from "@/components/ui/GlowGrid";
import CtaLink from "@/components/ui/CtaLink";

export default function FinalCTA() {
  const h = finalCta.heading;
  return (
    <section className="relative overflow-hidden border-t border-line">
      <GlowGrid cell={84} radius={260} />
      <div className="relative mx-auto flex min-h-[88svh] max-w-[1600px] flex-col items-center justify-center px-5 py-28 text-center md:px-10">
        <p data-reveal className="mb-8 text-sm text-muted">
          {finalCta.label}
        </p>
        <h2 data-reveal className="text-[clamp(3rem,9vw,9.5rem)] font-semibold leading-[0.92] tracking-[-0.055em]">
          {h.strong}
          <br />
          <span className="text-fg/35">{h.soft}</span>
        </h2>
        <p data-reveal className="mt-8 max-w-md text-[15px] leading-relaxed text-fg/65">
          {finalCta.body}
        </p>
        <div data-reveal className="mt-10 flex flex-wrap items-center justify-center gap-3">
          <CtaLink href={finalCta.cta.href}>{finalCta.cta.label}</CtaLink>
          <CtaLink href={finalCta.secondary.href} variant="ghost">
            {finalCta.secondary.label}
          </CtaLink>
        </div>
      </div>
    </section>
  );
}
