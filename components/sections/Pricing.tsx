"use client";

import { useState } from "react";
import Link from "next/link";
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

  return (
    <section id="pricing" className="border-t border-line">
      <div className="mx-auto max-w-[1600px] px-5 py-28 md:px-10 md:py-40">
        <SectionHeading number={pricing.number} label={pricing.label} heading={pricing.heading} />

        {/* Billing toggle */}
        <div data-reveal className="mt-14 flex md:mt-20 md:justify-end">
          <div role="group" aria-label="Billing period" className="relative inline-flex rounded-full border border-line bg-white/[0.02] p-1 text-sm">
            <span
              aria-hidden
              className={`absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-fg transition-transform duration-500 ease-[cubic-bezier(.2,.8,.2,1)] ${
                yearly ? "translate-x-full" : ""
              }`}
            />
            <button
              type="button"
              aria-pressed={!yearly}
              onClick={() => setYearly(false)}
              className={`relative w-36 rounded-full py-2.5 transition-colors duration-300 ${yearly ? "text-fg/60 hover:text-fg" : "text-bg"}`}
            >
              Monthly
            </button>
            <button
              type="button"
              aria-pressed={yearly}
              onClick={() => setYearly(true)}
              className={`relative w-36 rounded-full py-2.5 transition-colors duration-300 ${yearly ? "text-bg" : "text-fg/60 hover:text-fg"}`}
            >
              Yearly <span className={`ml-1 text-[10px] ${yearly ? "text-accent" : "text-up"}`}>{pricing.yearlyBadge}</span>
            </button>
          </div>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-3 md:gap-5">
          {pricing.plans.map((p) => {
            const perMonth = yearly ? Math.round(p.yearly / 12) : p.monthly;
            return (
              <article
                key={p.name}
                data-reveal
                data-glow
                className={`flex flex-col rounded-2xl border p-7 md:p-8 ${
                  p.featured
                    ? "border-accent/50 bg-[linear-gradient(180deg,rgba(47,91,255,0.14),rgba(47,91,255,0.02)_60%)]"
                    : "border-line bg-white/[0.015]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-semibold tracking-[-0.02em]">{p.name}</h3>
                  {p.badge && (
                    <span className="rounded-full bg-accent px-3 py-1 font-mono text-[10px] uppercase tracking-[0.15em] text-white">
                      {p.badge}
                    </span>
                  )}
                </div>
                <p className="mt-1 font-serif text-lg italic text-muted">{p.tagline}</p>

                <div className="mt-10 flex items-end gap-1">
                  <span className="mb-1.5 text-2xl text-fg/60">₹</span>
                  <RollingNumber
                    value={inr(perMonth)}
                    className="text-[clamp(3rem,5vw,4.25rem)] font-semibold tracking-[-0.04em]"
                  />
                  <span className="mb-1.5 ml-1 text-sm text-muted">/mo</span>
                </div>
                <p className="mt-3 h-5 text-sm text-muted">
                  {yearly ? `Billed ₹${inr(p.yearly)} yearly` : "Billed monthly"}
                </p>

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
                  className={`mt-10 rounded-full py-3.5 text-center text-[15px] font-medium transition-colors duration-300 ${
                    p.featured
                      ? "bg-accent text-white hover:bg-accent-soft"
                      : "border border-line hover:border-fg/40 hover:bg-white/[0.03]"
                  }`}
                >
                  {p.cta} <span aria-hidden>↗</span>
                </Link>
              </article>
            );
          })}
        </div>

        <p className="mt-8 text-xs text-muted">{pricing.note}</p>
      </div>
    </section>
  );
}
