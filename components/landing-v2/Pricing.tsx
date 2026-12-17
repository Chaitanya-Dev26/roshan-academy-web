import Link from "next/link";
import { faq, pricing } from "@/lib/content";
import PricingPlans from "./PricingPlans";
import Reveal from "./Reveal";
import SectionHead from "./SectionHead";
import { container } from "./ui";

/** Section 9a: plans */
export function Pricing() {
  return (
    <Reveal as="section" id="pricing" className={`${container} scroll-mt-16 py-10 md:py-14`}>
      <SectionHead id="pricing-title" title={pricing.heading.strong} accent={pricing.heading.soft} />
      <div className="mt-8">
        <PricingPlans />
      </div>

      <p className="mt-8 text-center text-[12px] text-muted/80 md:mt-10">{pricing.note}</p>
    </Reveal>
  );
}

function Plus() {
  return (
    <span aria-hidden className="v2-faq-icon grid size-7 shrink-0 place-items-center rounded-full bg-surface-2 text-fg/70 transition-[transform,background-color,color] duration-300">
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
        <path d="M6 1.5v9M1.5 6h9" />
      </svg>
    </span>
  );
}

/** Section 9b: questions in two columns (opens and closes without JavaScript) */
export function Faq() {
  const half = Math.ceil(faq.items.length / 2);
  const columns = [faq.items.slice(0, half), faq.items.slice(half)];
  return (
    <Reveal as="section" id="faq" className={`${container} scroll-mt-16 pb-10 pt-0 md:pb-14 md:pt-0`}>
      <SectionHead id="faq-title" title={faq.heading.strong} accent={faq.heading.soft} />

      <div className="mt-10 grid gap-3 md:mt-12 lg:grid-cols-2">
        {columns.map((col, c) => (
          <div key={c} className="space-y-3">
            {col.map((item, i) => (
              <details
                key={item.q}
                name="faq"
                className="v2-faq rv group rounded-2xl border border-line bg-white transition-shadow open:shadow-[0_20px_40px_-28px_rgba(16,24,40,0.3)]"
                style={{ ["--d" as string]: `${0.12 + (c + i * 2) * 0.05}s` }}
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-[15.5px] font-medium [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <Plus />
                </summary>
                <p className="px-5 pb-5 text-[15px] leading-relaxed text-muted">{item.a}</p>
              </details>
            ))}
          </div>
        ))}
      </div>

      <div className="rv mt-3 flex flex-col items-center justify-between gap-3 rounded-2xl border border-line bg-white px-5 py-4 sm:flex-row [--d:0.45s]">
        <p className="text-[15px] font-medium">Couldn&apos;t find your answer?</p>
        <Link
          href="/contact"
          className="inline-flex h-10 items-center gap-1.5 rounded-full bg-fg px-5 text-[14px] font-medium text-white transition-colors hover:bg-[#232838]"
        >
          Contact us
        </Link>
      </div>
    </Reveal>
  );
}
