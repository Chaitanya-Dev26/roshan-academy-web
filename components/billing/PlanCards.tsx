"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/kit/icons";
import { button, card } from "@/components/kit/styles";
import { Tag } from "@/components/kit/ui";

export type PlanOption = {
  name: string;
  tagline: string;
  features: string[];
  popular: boolean;
  monthly: { slug: string; paise: number } | null;
  yearly: { slug: string; paise: number } | null;
};

const inr = (paise: number) => `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;

/** The plans side by side, with one switch between monthly and yearly prices */
export default function PlanCards({ plans, yearlyNote, canBuy }: { plans: PlanOption[]; /** e.g. "2 months free" */ yearlyNote: string; /** False until payments are connected */ canBuy: boolean }) {
  const [yearly, setYearly] = useState(false);
  const hasYearly = plans.some((p) => p.yearly);
  return (
    <div>
      {hasYearly && (
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <div role="group" aria-label="Pay" className="inline-flex rounded-lg bg-[#ededed] p-1">
            {[false, true].map((y) => (
              <button key={String(y)} type="button" aria-pressed={yearly === y} onClick={() => setYearly(y)} className={`h-9 rounded-md px-4 text-[14px] font-medium transition-colors ${yearly === y ? "bg-surface text-fg shadow-[0_1px_2px_rgb(0_0_0/0.12)]" : "text-fg/65 hover:text-fg"}`}>
                {y ? "Yearly" : "Monthly"}
              </button>
            ))}
          </div>
          {yearlyNote && <p className="text-[14px] text-muted">{yearlyNote} with yearly</p>}
        </div>
      )}
      <ul className="grid gap-5 lg:grid-cols-3">
        {plans.map((p) => {
          const price = (yearly && p.yearly) || p.monthly || p.yearly!;
          const perYear = price === p.yearly;
          return (
            <li key={p.name} className={`${card} flex flex-col p-6 ${p.popular ? "border-fg shadow-[0_0_0_1px_var(--fg)]" : ""}`}>
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-[17px] font-semibold">{p.name}</h3>
                {p.popular && <Tag>Most popular</Tag>}
              </div>
              {p.tagline && <p className="mt-1 text-[14px] text-muted">{p.tagline}</p>}
              <p className="mt-5">
                <span className="v2-display text-[30px] font-semibold leading-none">{inr(price.paise)}</span>
                <span className="ml-1.5 text-[14px] text-muted">{perYear ? "a year" : "a month"}</span>
              </p>
              <p className="mt-1.5 text-[13px] text-muted">{perYear ? `${inr(price.paise / 12)} a month, paid once a year` : "Cancel anytime"}</p>
              {canBuy ? (
                <Link href={`/checkout/${price.slug}`} className={`${button(p.popular ? "primary" : "secondary", "lg")} mt-6`}>
                  Choose {p.name}
                </Link>
              ) : (
                <span aria-disabled className={`${button("secondary", "lg")} mt-6`}>
                  Opening soon
                </span>
              )}
              {p.features.length > 0 && (
                <ul className="mt-6 space-y-2.5 border-t border-line pt-5 text-[14px] text-fg/80">
                  {p.features.map((f) => (
                    <li key={f} className="flex gap-2.5 leading-snug">
                      <Icon name="check" className="mt-0.5 size-4 text-fg" stroke={1.7} />
                      {f}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
