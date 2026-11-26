"use client";

import { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { curriculum } from "@/lib/content";

gsap.registerPlugin(ScrollTrigger);

/** Pinned horizontal scroll of module cards on desktop; native swipe on mobile. */
export default function Curriculum() {
  const pinWrap = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const mm = gsap.matchMedia();
    mm.add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
      const t = track.current;
      const w = pinWrap.current;
      if (!t || !w) return;
      const distance = () => Math.max(0, t.scrollWidth - window.innerWidth);
      gsap.to(t, {
        x: () => -distance(),
        ease: "none",
        scrollTrigger: {
          trigger: w,
          start: "top top",
          end: () => `+=${distance()}`,
          pin: true,
          scrub: 0.6,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            if (bar.current) bar.current.style.transform = `scaleX(${self.progress})`;
          },
        },
      });
    });
    return () => mm.revert();
  }, []);

  const h = curriculum.heading;

  return (
    <section id="curriculum" className="border-t border-line">
      <div ref={pinWrap} className="flex min-h-svh flex-col justify-center gap-10 overflow-hidden py-24 md:h-svh md:gap-8 md:pb-8 md:pt-24">
        <div className="mx-auto grid w-full max-w-[1600px] gap-6 px-5 md:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)] md:gap-10 md:px-10">
          <p className="font-serif text-4xl italic leading-none text-fg/90 md:text-5xl">( {curriculum.number} )</p>
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="mb-4 text-sm text-accent-soft">{curriculum.label}</p>
              <h2 className="text-[clamp(2rem,3.8vw,3.6rem)] font-semibold leading-[0.95] tracking-[-0.04em]">
                {h.pre} <span className="font-serif font-normal italic tracking-[-0.01em]">{h.accent}</span> {h.post}
              </h2>
            </div>
            <p className="max-w-xs text-[15px] leading-relaxed text-fg/60">{curriculum.intro}</p>
          </div>
        </div>

        {/* Track */}
        <div className="max-md:snap-x max-md:snap-mandatory max-md:overflow-x-auto max-md:[scrollbar-width:none]">
          <div ref={track} className="flex w-max gap-4 px-5 md:gap-5 md:px-10">
            {curriculum.modules.map((m) => (
              <article
                key={m.n}
                data-glow
                className="group flex min-h-[420px] w-[82vw] shrink-0 snap-start flex-col justify-between gap-8 rounded-2xl border border-line bg-white/[0.015] p-6 transition-[transform,background-color] duration-500 hover:-translate-y-1.5 hover:bg-white/[0.03] md:h-[clamp(400px,52svh,500px)] md:w-[400px] md:p-7"
              >
                <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
                  <span>Module {m.n}</span>
                  <span>{m.lessons} lessons</span>
                </div>
                <div>
                  <span className="font-serif text-6xl italic leading-none text-fg/15 transition-colors duration-500 group-hover:text-accent-soft/60">
                    {m.n}
                  </span>
                  <h3 className="mt-4 text-[1.7rem] font-semibold leading-tight tracking-[-0.03em]">{m.title}</h3>
                  <p className="mt-3 text-[15px] leading-relaxed text-fg/60">{m.desc}</p>
                </div>
                <div>
                  <ul className="divide-y divide-line border-y border-line text-sm text-fg/75">
                    {m.topics.map((t) => (
                      <li key={t} className="flex items-center justify-between py-2.5">
                        {t}
                        <span className="text-muted">·</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-5 flex items-center justify-between">
                    <span className="font-mono text-xs text-muted">{m.duration}</span>
                    <span className="grid size-10 place-items-center rounded-full border border-line text-sm transition-colors duration-300 group-hover:border-accent group-hover:bg-accent group-hover:text-white">
                      ↗
                    </span>
                  </div>
                </div>
              </article>
            ))}
            {/* End spacer so the last card can reach the centre */}
            <div aria-hidden className="hidden w-[18vw] shrink-0 md:block" />
          </div>
        </div>

        <div className="mx-auto hidden w-full max-w-[1600px] items-center gap-4 px-10 md:flex">
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">Scroll</span>
          <div className="h-px flex-1 bg-line">
            <div ref={bar} className="h-px w-full origin-left scale-x-0 bg-accent" />
          </div>
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
            {String(curriculum.modules.length).padStart(2, "0")} modules
          </span>
        </div>
      </div>
    </section>
  );
}
