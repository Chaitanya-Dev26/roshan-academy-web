"use client";

import { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { hero } from "@/lib/content";
import { onIntroDone } from "@/lib/intro";
import CtaLink from "@/components/ui/CtaLink";
import { buttonClass } from "@/components/ui/styles";
import Ticker from "@/components/ui/Ticker";
import MarketStatus from "@/components/ui/MarketStatus";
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

  const display = "font-sans font-semibold leading-[0.9] tracking-[-0.055em] text-[clamp(3.25rem,min(9vw,14svh),10.5rem)]";

  return (
    <section ref={root} className="relative h-svh min-h-[680px] w-full overflow-hidden">
      {/* Minimal box grid; borders near the cursor glow very slightly */}
      <div className="hero-grid absolute inset-0">
        <GlowGrid cell={84} radius={260} />
      </div>

      {/* Keep the ticker readable */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-bg via-bg/70 to-transparent" />

      <div className="pointer-events-none relative flex h-full flex-col">
        <div className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col justify-between px-5 pb-8 pt-28 md:px-10 md:pt-32">
          {/* Top-left block */}
          <h1 className={`hero-tl ${display}`}>
            <span className="hero-line line-mask line-mask--deep">
              <span className="text-fg/35">{hero.topLeft.muted}</span>
            </span>
            <span className="hero-line line-mask line-mask--deep">
              <span className="text-fg">{hero.topLeft.accent}.</span>
            </span>
            <span className="sr-only">
              {" "}
              {hero.bottomRight.strong} {hero.bottomRight.muted}.
            </span>
          </h1>

          {/* Bottom row: blurb + CTA left, big words right */}
          <div className="flex flex-col-reverse gap-8 md:flex-row md:items-end md:justify-between">
            <div className="pointer-events-auto max-w-[32rem]">
              <p className="hero-fade mb-7 max-w-sm text-[15px] leading-relaxed text-fg/65">{hero.blurb}</p>
              <div className="hero-fade flex flex-wrap items-center gap-3">
                <CtaLink href={hero.cta.href}>{hero.cta.label}</CtaLink>
                <CtaPlay href={hero.secondary.href}>{hero.secondary.label}</CtaPlay>
              </div>
              <MarketStatus className="hero-fade mt-5" />
            </div>

            <div aria-hidden className={`hero-br text-right ${display}`}>
              <span className="hero-line line-mask line-mask--deep">
                <span className="text-fg">{hero.bottomRight.strong}</span>
              </span>
              <span className="hero-line line-mask line-mask--deep">
                <span className="text-fg/35">{hero.bottomRight.muted}.</span>
              </span>
            </div>
          </div>
        </div>

        {/* Ticker strip */}
        <div className="hero-ticker pointer-events-auto">
          <Ticker />
        </div>
      </div>
    </section>
  );
}

function CtaPlay({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} className={`group ${buttonClass("ghost", "xl")}`}>
      <svg viewBox="0 0 16 16" className="size-3.5 text-fg/70 transition-colors group-hover:text-fg" fill="currentColor" aria-hidden>
        <path d="M5 3.4v9.2a.6.6 0 0 0 .9.5l7.3-4.6a.6.6 0 0 0 0-1L5.9 2.9a.6.6 0 0 0-.9.5Z" />
      </svg>
      {children}
    </a>
  );
}
