"use client";

import Link from "next/link";
import { useState } from "react";
import RollingNumber from "@/components/ui/RollingNumber";
import { pricing } from "@/lib/content";

const inr = (n: number) => n.toLocaleString("en-IN");

function Tick({ onBlue }: { onBlue: boolean }) {
  return (
    <span aria-hidden className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${onBlue ? "bg-white/20 text-white" : "bg-accent/10 text-accent"}`}>
      <svg width="10" height="10" viewBox="0 0 8 8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M1.6 4.2l1.6 1.6L6.4 2.4" />
      </svg>
    </span>
  );
}

/** Monthly / yearly toggle and the three plans. Pro is the solid blue card. */
export default function PricingPlans() {
  const [yearly, setYearly] = useState(false);

  return (
    <>
      <div className="rv flex justify-center [--d:0.14s]">
        <div role="group" aria-label="Billing period" className="relative inline-grid grid-cols-2 rounded-full border border-line bg-white p-1 text-[14px] font-medium shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
          <span
            aria-hidden
            className={`absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-fg transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${yearly ? "translate-x-full" : ""}`}
          />
          <button
            aria-pressed={!yearly}
            onClick={() => setYearly(false)}
            className={`relative whitespace-nowrap rounded-full px-5 py-2 transition-colors duration-300 ${yearly ? "text-fg/60 hover:text-fg" : "text-white"}`}
          >
            Monthly
          </button>
          <button
            aria-pressed={yearly}
            onClick={() => setYearly(true)}
            className={`relative whitespace-nowrap rounded-full px-5 py-2 transition-colors duration-300 ${yearly ? "text-white" : "text-fg/60 hover:text-fg"}`}
          >
            Yearly
            <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[11px] ${yearly ? "bg-white/15 text-white" : "bg-up/12 text-[#0b8a51]"}`}>
              {pricing.yearlyBadge}
            </span>
          </button>
        </div>
      </div>

      <div className="mt-10 grid items-stretch gap-4 md:mt-12 lg:grid-cols-3">
        {pricing.plans.map((p, i) => {
          const blue = p.featured;
          const perMonth = yearly ? Math.round(p.yearly / 12) : p.monthly;
          return (
            <article
              key={p.name}
              className={`rv relative flex flex-col rounded-[28px] p-7 md:p-8 ${
                blue
                  ? "bg-accent text-white shadow-[0_40px_80px_-40px_rgba(47,91,255,0.9),inset_0_1px_0_rgba(255,255,255,0.18)] lg:-my-4 lg:py-12"
                  : "border border-line bg-white"
              }`}
              style={{ ["--d" as string]: `${0.18 + i * 0.08}s` }}
            >
              {blue && (
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0 overflow-hidden rounded-[28px] [mask-image:linear-gradient(to_bottom,#000,transparent_70%)]"
                >
                  <div className="absolute -right-20 -top-24 size-72 rounded-full bg-white/15 blur-3xl" />
                </div>
              )}

              <div className="relative flex items-center justify-between gap-3">
                <h3 className="v2-display text-[22px] font-semibold">{p.name}</h3>
                {p.badge && <span className="rounded-full bg-white px-3 py-1 text-[12px] font-semibold text-accent">{p.badge}</span>}
              </div>
              <p className={`relative mt-1 text-[15px] ${blue ? "text-white/75" : "text-muted"}`}>{p.tagline}</p>

              <div className="relative mt-7 flex items-end gap-1.5">
                <span className="v2-display text-[clamp(2.75rem,4vw,3.5rem)] font-semibold leading-none">
                  ₹<RollingNumber value={inr(perMonth)} />
                </span>
                <span className={`pb-1 text-[15px] ${blue ? "text-white/70" : "text-muted"}`}>/month</span>
              </div>
              <p className={`relative mt-2 h-5 text-[13px] ${blue ? "text-white/70" : "text-muted"}`}>
                {yearly ? `Billed ₹${inr(p.yearly)} once a year` : "Billed monthly"}
              </p>

              <Link
                href={`/checkout/${p.name.toLowerCase()}-${yearly ? "yearly" : "monthly"}`}
                className={`relative mt-7 inline-flex h-12 items-center justify-center rounded-full text-[15px] font-semibold transition-colors ${
                  blue ? "bg-white text-accent hover:bg-white/90" : "bg-fg text-white hover:bg-[#232838]"
                }`}
              >
                {p.cta}
              </Link>

              <ul className={`relative mt-8 space-y-3 border-t pt-7 text-[15px] ${blue ? "border-white/20" : "border-line"}`}>
                {p.features.map((f) => (
                  <li key={f} className="flex gap-3">
                    <Tick onBlue={blue} />
                    <span className={blue ? "text-white/90" : "text-fg/80"}>{f}</span>
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>
    </>
  );
}
