"use client";

import { useState } from "react";
import { faq } from "@/lib/content";
import SectionHeading from "@/components/ui/SectionHeading";

export default function FAQ() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <section id="faq" className="border-t border-line">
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
                      <span className="font-mono text-xs text-muted">{String(i + 1).padStart(2, "0")}</span>
                      <span className="text-lg font-medium tracking-[-0.01em] transition-colors group-hover:text-fg md:text-2xl">
                        {item.q}
                      </span>
                    </span>
                    <span
                      aria-hidden
                      className={`relative grid size-9 shrink-0 place-items-center rounded-full border transition-all duration-500 ${
                        isOpen ? "rotate-45 border-accent bg-accent text-white" : "border-line text-fg/70 group-hover:border-fg/40"
                      }`}
                    >
                      +
                    </span>
                  </button>
                  <div
                    id={id}
                    role="region"
                    className={`grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(.2,.8,.2,1)] ${
                      isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                    }`}
                  >
                    <div className="overflow-hidden">
                      <p className="max-w-2xl pb-7 pl-9 text-[15px] leading-relaxed text-fg/60 md:pl-10 md:text-base">{item.a}</p>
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
