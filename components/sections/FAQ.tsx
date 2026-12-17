"use client";

import { useState } from "react";
import { faq } from "@/lib/content";
import SectionHeading from "@/components/ui/SectionHeading";

export default function FAQ() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <section id="faq">
      <div className="mx-auto max-w-[1600px] px-5 py-28 md:px-10 md:py-40">
        <SectionHeading number={faq.number} label={faq.label} heading={faq.heading} />

        <div className="mt-16 grid md:mt-24 md:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)] md:gap-10">
          <div className="hidden md:block" />
          <ul className="border-t border-line">
            {faq.items.map((item, i) => {
              const isOpen = open === i;
              const id = `faq-panel-${i}`;
              return (
                <li key={item.q} data-reveal className="border-b border-line">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={id}
                    onClick={() => setOpen(isOpen ? null : i)}
                    className="group flex w-full items-center justify-between gap-6 py-6 text-left md:py-7"
                  >
                    <span className="flex items-baseline gap-5">
                      <span className="w-4 shrink-0 font-mono text-sm tabular-nums text-muted">{i + 1}</span>
                      <span className="text-lg font-medium tracking-[-0.02em] text-fg/85 transition-colors group-hover:text-fg md:text-2xl">
                        {item.q}
                      </span>
                    </span>
                    <svg
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      aria-hidden
                      className={`size-4 shrink-0 transition-transform duration-500 ${isOpen ? "rotate-45 text-fg" : "text-muted group-hover:text-fg"}`}
                    >
                      <path d="M8 2.5v11M2.5 8h11" />
                    </svg>
                  </button>
                  <div
                    id={id}
                    role="region"
                    className={`grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(.2,.8,.2,1)] ${
                      isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                    }`}
                  >
                    <div className="overflow-hidden">
                      <p className="max-w-2xl pb-7 pl-9 text-[15px] leading-relaxed text-fg/60 md:text-base">{item.a}</p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
