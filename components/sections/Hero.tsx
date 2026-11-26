"use client";

import { useLayoutEffect, useRef } from "react";
import Link from "next/link";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { hero } from "@/lib/content";
import { onIntroDone } from "@/lib/intro";
import SplitPillButton from "@/components/ui/SplitPillButton";
import Ticker from "@/components/ui/Ticker";
import GlowGrid from "@/components/ui/GlowGrid";

gsap.registerPlugin(ScrollTrigger);

export default function Hero() {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let unsubscribe = () => {};
    const ctx = gsap.context(() => {
      // Intro waits for the preloader curtain
      const tl = gsap.timeline({ paused: true, defaults: { ease: "expo.out" } });
      tl.from(".hero-grid", { opacity: 0, duration: 2.2, ease: "power2.out" })
        .from(".hero-line > *", { yPercent: 110, duration: 1.4, stagger: 0.09 }, 0.15)
        .from(".hero-fade", { opacity: 0, y: 24, duration: 1.1, stagger: 0.08 }, 0.7)
        .from(".hero-ticker", { opacity: 0, y: 30, duration: 1.2 }, 0.9);
      unsubscribe = onIntroDone(() => tl.play());

      // Gentle parallax: corner blocks drift apart as you scroll away
      const st = { trigger: root.current, start: "top top", end: "bottom top", scrub: true };
      gsap.to(".hero-tl", { yPercent: -30, ease: "none", scrollTrigger: { ...st } });
      gsap.to(".hero-br", { yPercent: 30, ease: "none", scrollTrigger: { ...st } });
      gsap.to(".hero-grid", { yPercent: 12, ease: "none", scrollTrigger: { ...st } });
    }, root);
    return () => {
      unsubscribe();
      ctx.revert();
    };
  }, []);

  const display =
    "font-sans font-semibold uppercase leading-[0.86] tracking-[-0.045em] text-[clamp(3rem,min(8.4vw,13.5svh),10rem)]";
  const serif = "font-serif italic font-normal normal-case tracking-[-0.02em] leading-[0.9]";

  return (
    <section ref={root} className="relative h-svh min-h-[680px] w-full overflow-hidden">
      {/* Minimal box grid; borders near the cursor glow very slightly */}
      <div className="hero-grid absolute inset-0">
        <GlowGrid cell={84} radius={260} />
      </div>

      {/* Keep the ticker readable */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-bg via-bg/70 to-transparent"
      />

      <div className="pointer-events-none relative flex h-full flex-col">
        <div className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col justify-between px-5 pb-6 pt-28 md:px-10 md:pt-36">
          {/* Top-left block */}
          <h1 className={`hero-tl ${display}`}>
            <span className="hero-line line-mask">
              <span className="text-muted">{hero.topLeft.muted}</span>
            </span>
            <span className="hero-line line-mask">
              <span className={`${serif} text-fg`}>{hero.topLeft.accent}</span>
            </span>
            <span className="sr-only">
              {" "}
              {hero.bottomRight.strong} {hero.bottomRight.muted}
            </span>
          </h1>

          {/* Bottom row: blurb + CTA left, big words right */}
          <div className="flex flex-col-reverse gap-8 md:flex-row md:items-end md:justify-between">
            <div className="pointer-events-auto max-w-sm">
              <p className="hero-fade mb-7 text-[15px] leading-relaxed text-fg/70">{hero.blurb}</p>
              <div className="hero-fade flex flex-wrap items-center gap-5">
                <SplitPillButton href={hero.cta.href} label={hero.cta.label} />
                <Link
                  href={hero.secondary.href}
                  className="group flex items-center gap-2 text-sm text-fg/70 transition-colors hover:text-fg"
                >
                  <span className="grid size-9 place-items-center rounded-full border border-line bg-bg transition-colors group-hover:border-fg/40">
                    ▶
                  </span>
                  {hero.secondary.label}
                </Link>
              </div>
            </div>

            <div aria-hidden className={`hero-br text-right ${display}`}>
              <span className="hero-line line-mask">
                <span className="text-fg">{hero.bottomRight.strong}</span>
              </span>
              <span className="hero-line line-mask">
                <span className="text-muted">{hero.bottomRight.muted}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Ticker strip */}
        <div className="hero-ticker pointer-events-auto pb-5 md:pb-6">
          <Ticker />
        </div>
      </div>
    </section>
  );
}
