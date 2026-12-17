"use client";

import { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { brand } from "@/lib/content";
import { lockScroll, unlockScroll } from "@/lib/lenis";
import { markIntroDone } from "@/lib/intro";

/** Counter 00 → 100 like a price ticking up, then the curtain lifts and the hero plays. */
export default function Preloader() {
  const root = useRef<HTMLDivElement>(null);
  const num = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.style.display = "none";
      markIntroDone();
      return;
    }

    let locked = true;
    lockScroll();
    const release = () => {
      if (!locked) return;
      locked = false;
      unlockScroll();
    };

    const counter = { v: 0 };
    const ctx = gsap.context(() => {
      gsap
        .timeline()
        .to(counter, {
          v: 100,
          duration: 1.5,
          ease: "power2.inOut",
          onUpdate: () => {
            if (num.current) num.current.textContent = String(Math.round(counter.v)).padStart(2, "0");
          },
        })
        .to(bar.current, { scaleX: 1, duration: 1.5, ease: "power2.inOut" }, 0)
        .to(".pl-fade", { opacity: 0, y: -16, duration: 0.45, ease: "power2.in", stagger: 0.04 }, "+=0.1")
        .to(el, {
          yPercent: -100,
          duration: 1,
          ease: "expo.inOut",
          onStart: () => {
            release();
            markIntroDone();
          },
        }, "-=0.15")
        .set(el, { display: "none" });
    }, root);

    return () => {
      ctx.revert();
      release();
    };
  }, []);

  return (
    <div
      ref={root}
      className="fixed inset-0 z-[100] flex flex-col justify-between bg-bg px-5 py-6 md:px-10 md:py-8"
      aria-hidden
    >
      <div className="pl-fade flex items-baseline justify-between text-sm text-muted">
        <span className="font-semibold tracking-[0.18em] text-fg">{brand.name}</span>
        <span>Loading</span>
      </div>
      <div className="pl-fade">
        <span
          ref={num}
          className="block font-mono text-[clamp(4.5rem,15vw,13rem)] leading-none tracking-[-0.06em] tabular-nums text-fg"
        >
          00
        </span>
        <div className="mt-6 h-px w-full bg-line">
          <div ref={bar} className="h-px w-full origin-left scale-x-0 bg-accent" />
        </div>
      </div>
    </div>
  );
}
