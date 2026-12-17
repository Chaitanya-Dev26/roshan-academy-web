"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { lesson } from "@/lib/content";
import { lockScroll, unlockScroll } from "@/lib/lenis";
import SectionHeading from "@/components/ui/SectionHeading";

gsap.registerPlugin(ScrollTrigger);

export default function LessonPreview() {
  const box = useRef<HTMLButtonElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  // The player frame grows to full width as it scrolls into view
  useLayoutEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const tween = gsap.fromTo(
      box.current,
      { scale: 0.86, borderRadius: 24 },
      {
        scale: 1,
        borderRadius: 8,
        ease: "none",
        scrollTrigger: { trigger: box.current, start: "top bottom", end: "center 55%", scrub: true },
      },
    );
    return () => {
      tween.scrollTrigger?.kill();
      tween.kill();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const trigger = box.current;
    lockScroll();
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      unlockScroll();
      window.removeEventListener("keydown", onKey);
      trigger?.focus();
    };
  }, [open]);

  return (
    <section id="lesson" className="mx-auto max-w-[1600px] px-5 py-28 md:px-10 md:py-40">
      <SectionHeading number={lesson.number} label={lesson.label} heading={lesson.heading} aside={lesson.note} />

      <button
        ref={box}
        type="button"
        data-glow
        onClick={() => setOpen(true)}
        className="group relative mt-16 block aspect-[4/5] w-full overflow-hidden rounded-lg border border-line bg-surface text-left sm:aspect-video md:mt-24"
      >
        <span className="sr-only">Play free lesson: </span>
        <div aria-hidden className="grid-lines absolute inset-0 opacity-70" />
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(ellipse_45%_55%_at_50%_50%,rgba(47,91,255,0.16),transparent_70%)]"
        />

        {/* Play button */}
        <span className="absolute left-1/2 top-1/2 grid size-20 -translate-x-1/2 -translate-y-1/2 place-items-center md:size-24">
          <span className="absolute inset-0 rounded-full border border-fg/15 transition-transform duration-700 ease-[cubic-bezier(.2,.8,.2,1)] group-hover:scale-[1.35] group-hover:opacity-0" />
          <span className="relative grid size-full place-items-center rounded-full bg-fg text-bg transition-transform duration-500 ease-[cubic-bezier(.2,.8,.2,1)] group-hover:scale-105">
            <svg viewBox="0 0 24 24" className="ml-1 size-6 md:size-7" fill="currentColor" aria-hidden>
              <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" />
            </svg>
          </span>
        </span>

        <span className="absolute left-5 top-5 text-[13px] text-muted md:left-8 md:top-8">Lesson 2.1 · Price action</span>
        <span className="absolute inset-x-5 bottom-5 flex flex-col gap-2 md:inset-x-8 md:bottom-8 md:flex-row md:items-end md:justify-between">
          <span className="max-w-xl text-[clamp(1.4rem,2.6vw,2.4rem)] font-semibold leading-tight tracking-[-0.035em]">
            {lesson.title}
          </span>
          <span className="font-mono text-sm tabular-nums text-fg/60">{lesson.duration}</span>
        </span>
      </button>

      {/* Video modal */}
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lesson.title}
          className="fixed inset-0 z-[90] grid place-items-center bg-bg/90 p-4 backdrop-blur-md md:p-10"
          onClick={() => setOpen(false)}
          data-lenis-prevent
        >
          <div
            className="relative aspect-video w-full max-w-6xl overflow-hidden rounded-lg border border-line bg-black"
            onClick={(e) => e.stopPropagation()}
          >
            {lesson.youtubeId ? (
              <iframe
                className="absolute inset-0 size-full"
                src={`https://www.youtube-nocookie.com/embed/${lesson.youtubeId}?autoplay=1&rel=0`}
                title={lesson.title}
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <div className="grid-lines absolute inset-0 grid place-items-center p-6 text-center">
                <div>
                  <p className="text-2xl font-semibold tracking-[-0.03em] md:text-4xl">Coming soon</p>
                  <p className="mt-3 text-sm text-fg/60">The free lesson video will play here.</p>
                </div>
              </div>
            )}
          </div>
          <button
            ref={closeBtn}
            type="button"
            onClick={() => setOpen(false)}
            className="absolute right-4 top-4 grid size-10 place-items-center rounded-md border border-line-strong bg-surface text-lg transition-colors hover:bg-surface-2 md:right-8 md:top-8"
            aria-label="Close video"
          >
            ×
          </button>
        </div>
      )}
    </section>
  );
}
