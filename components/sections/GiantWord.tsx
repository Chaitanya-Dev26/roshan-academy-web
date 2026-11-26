"use client";

import { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { giantWord } from "@/lib/content";

gsap.registerPlugin(ScrollTrigger);

/** Full-width word whose gradient sweeps across it as you scroll (InvestUp "empower"). */
export default function GiantWord() {
  const root = useRef<HTMLElement>(null);
  const grad = useRef<SVGLinearGradientElement>(null);

  useLayoutEffect(() => {
    const g = grad.current;
    if (!g) return;
    const set = (x: number) => {
      g.setAttribute("x1", String(x));
      g.setAttribute("x2", String(x + 1000));
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      set(0);
      return;
    }
    const obj = { x: -1000 };
    set(obj.x);
    const tween = gsap.to(obj, {
      x: 1000,
      ease: "none",
      onUpdate: () => set(obj.x),
      scrollTrigger: { trigger: root.current, start: "top bottom", end: "bottom top", scrub: true },
    });
    return () => {
      tween.scrollTrigger?.kill();
      tween.kill();
    };
  }, []);

  return (
    <section ref={root} aria-label={giantWord.word} className="overflow-hidden px-5 py-24 md:px-10 md:py-36">
      <svg viewBox="0 0 1000 150" className="block h-auto w-full" aria-hidden>
        <defs>
          <linearGradient ref={grad} id="giant-grad" gradientUnits="userSpaceOnUse" x1="-1000" y1="0" x2="0" y2="0">
            <stop offset="0" stopColor="#1d2027" />
            <stop offset="0.32" stopColor="#2f5bff" />
            <stop offset="0.5" stopColor="#f4f4f5" />
            <stop offset="0.68" stopColor="#2f5bff" />
            <stop offset="1" stopColor="#1d2027" />
          </linearGradient>
        </defs>
        <text
          x="0"
          y="138"
          textLength="1000"
          lengthAdjust="spacingAndGlyphs"
          fill="url(#giant-grad)"
          fontSize="184"
          fontWeight="600"
          letterSpacing="-6"
          style={{ fontFamily: "var(--font-inter-tight)" }}
        >
          {giantWord.word}
        </text>
      </svg>
      <div className="mt-8 flex flex-wrap justify-between gap-4 font-mono text-[11px] uppercase tracking-[0.25em] text-muted">
        {giantWord.tags.map((t) => (
          <span key={t}>( {t} )</span>
        ))}
      </div>
    </section>
  );
}
