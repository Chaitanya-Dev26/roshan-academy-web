"use client";

import { useState } from "react";
import Link from "next/link";
import { buttonClass } from "@/components/ui/styles";
import { pricing } from "@/lib/content";
import SectionHeading from "@/components/ui/SectionHeading";
import RollingNumber from "@/components/ui/RollingNumber";

const inr = (n: number) => n.toLocaleString("en-IN");

function Check() {
  return (
    <svg viewBox="0 0 16 16" className="mt-1 size-3.5 shrink-0 text-accent-soft" fill="none" aria-hidden>
      <path d="m3 8.5 3 3 7-7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Pricing() {
  const [yearly, setYearly] = useState(false);

  const toggle = (
    <div role="group" aria-label="Billing period" className="relative inline-grid grid-cols-2 rounded-md border border-line-strong bg-surface p-1 text-sm lg:float-right">
      <span
        aria-hidden
        className={`absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded bg-fg transition-transform duration-500 ease-[cubic-bezier(.2,.8,.2,1)] ${
          yearly ? "translate-x-full" : ""
        }`}
      />
      <button
        type="button"
        aria-pressed={!yearly}
        onClick={() => setYearly(false)}
        className={`relative h-8 whitespace-nowrap rounded px-4 transition-colors duration-300 ${yearly ? "text-fg/60 hover:text-fg" : "text-bg"}`}
      >
        Monthly
      </button>
      <button
        type="button"
        aria-pressed={yearly}
        onClick={() => setYearly(true)}
        className={`relative h-8 whitespace-nowrap rounded px-4 transition-colors duration-300 ${yearly ? "text-bg" : "text-fg/60 hover:text-fg"}`}
      >
        Yearly <span className={`ml-1 text-[11px] ${yearly ? "text-accent" : "text-up"}`}>{pricing.yearlyBadge}</span>
      </button>
    </div>
  );

  return (
    <section id="pricing" className="mx-auto max-w-[1600px] scroll-mt-16 px-5 py-28 md:px-10 md:py-40">
      <SectionHeading number={pricing.number} label={pricing.label} heading={pricing.heading} aside={toggle} />

      <div className="mt-16 grid gap-px overflow-hidden rounded-lg border border-line bg-line md:mt-24 md:grid-cols-3">
        {pricing.plans.map((p) => {
          const perMonth = yearly ? Math.round(p.yearly / 12) : p.monthly;
          return (
            <article key={p.name} data-reveal className={`relative flex flex-col p-7 md:p-9 ${p.featured ? "bg-surface" : "bg-bg"}`}>
              {p.featured && <span aria-hidden className="absolute inset-x-0 top-0 h-0.5 bg-accent" />}
              <div className="flex items-center justify-between gap-4">
                <h3 className="text-lg font-semibold tracking-[-0.02em]">{p.name}</h3>
                {p.badge && (
                  <span className="flex items-center gap-2 text-xs text-accent-soft">
                    <span aria-hidden className="size-1.5 rounded-full bg-accent" />
                    {p.badge}
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm text-muted">{p.tagline}</p>

              <div className="mt-10 flex items-baseline gap-1">
                <span className="text-xl text-fg/50">₹</span>
                <RollingNumber value={inr(perMonth)} className="text-[clamp(2.8rem,4.4vw,3.75rem)] font-semibold tracking-[-0.045em]" />
                <span className="ml-1 text-sm text-muted">/month</span>
              </div>
              <p className="mt-2 h-5 text-sm text-muted">{yearly ? `Billed ₹${inr(p.yearly)} yearly` : "Billed monthly"}</p>

              <ul className="mt-8 flex-1 space-y-3 border-t border-line pt-8 text-[15px] text-fg/80">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-3">
                    <Check />
                    {f}
                  </li>
                ))}
              </ul>

              <Link
                // Checkout sends logged-out visitors to sign up first, then back here
                href={`/checkout/${p.name.toLowerCase()}-${yearly ? "yearly" : "monthly"}`}
                className={`mt-10 w-full ${buttonClass(p.featured ? "primary" : "ghost", "xl")}`}
              >
                {p.cta}
              </Link>
            </article>
          );
        })}
      </div>

      <p className="mt-6 text-xs text-muted">{pricing.note}</p>
    </section>
  );
}
