"use client";

import { useEffect, useRef, useState } from "react";
import Avatar from "./Avatar";

type Story = { name: string; city: string; tag: string; quote: string };

function QuoteMark() {
  return (
    <svg aria-hidden width="34" height="28" viewBox="0 0 34 28" className="text-accent">
      <path
        fill="currentColor"
        d="M0 28V16.6C0 7.4 4.6 1.9 13.8 0l1.6 4.2C10.2 5.7 7.7 8.8 7.5 13.3H14V28H0zm19.6 0V16.6C19.6 7.4 24.2 1.9 33.4 0L35 4.2c-5.2 1.5-7.7 4.6-7.9 9.1h6.5V28h-14z"
      />
    </svg>
  );
}

/**
 * Testimonial carousel: the middle card is in focus, the rest fade back. Auto-advances, pauses on hover.
 * The list is rendered three times so there are always cards on both sides; after sliding into the
 * first or last copy it jumps back to the middle copy without animating.
 */
export default function StoriesCarousel({ stories }: { stories: Story[] }) {
  const n = stories.length;
  const [pos, setPos] = useState(n);
  const [animate, setAnimate] = useState(true);
  const [paused, setPaused] = useState(false);
  const startX = useRef<number | null>(null);
  const active = pos % n;
  const go = (i: number) => {
    setAnimate(true);
    setPos(i);
  };
  const step = (d: number) => go(pos + d);

  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => {
      setAnimate(true);
      setPos((p) => p + 1);
    }, 5000);
    return () => clearInterval(id);
  }, [paused]);

  // Re-enable the transition on the frame after a silent jump
  useEffect(() => {
    if (animate) return;
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setAnimate(true)));
    return () => cancelAnimationFrame(id);
  }, [animate]);

  const settle = () => {
    if (pos < n || pos >= 2 * n) {
      setAnimate(false);
      setPos(n + active);
    }
  };
  const looped = [...stories, ...stories, ...stories];

  return (
    <div
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div
        className="relative overflow-hidden py-6 [--card:290px] [--gap:14px] sm:[--card:380px] sm:[--gap:22px]"
        onPointerDown={(e) => (startX.current = e.clientX)}
        onPointerUp={(e) => {
          if (startX.current === null) return;
          const dx = e.clientX - startX.current;
          if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1);
          startX.current = null;
        }}
      >
        <ul
          aria-live="polite"
          onTransitionEnd={(e) => e.target === e.currentTarget && settle()}
          className={`relative left-1/2 flex w-max gap-[var(--gap)] ${animate ? "transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]" : ""}`}
          style={{ transform: `translateX(calc(-1 * (${pos} * (var(--card) + var(--gap)) + var(--card) / 2)))` }}
        >
          {looped.map((s, i) => {
            const on = i === pos;
            return (
              <li
                key={`${s.name}-${i}`}
                aria-hidden={!on}
                onClick={() => go(i)}
                className={`flex w-[var(--card)] shrink-0 cursor-pointer flex-col rounded-[24px] border border-line bg-white p-6 sm:p-7 ${
                  animate ? "transition-[opacity,transform,box-shadow] duration-700" : ""
                } ${
                  on ? "scale-100 opacity-100 shadow-[0_30px_60px_-30px_rgba(16,24,40,0.35)]" : "scale-[0.92] opacity-45"
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <Avatar name={s.name} className="size-12 text-[14px]" />
                    <div>
                      <p className="font-semibold">{s.name}</p>
                      <p className="text-[13px] text-accent">
                        {s.tag} · {s.city}
                      </p>
                    </div>
                  </div>
                  <QuoteMark />
                </div>
                <blockquote className="mt-5 text-[16px] leading-relaxed text-fg/80">&ldquo;{s.quote}&rdquo;</blockquote>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="mt-4 flex items-center justify-center gap-4">
        <button
          onClick={() => step(-1)}
          aria-label="Previous story"
          className="grid size-10 place-items-center rounded-full border border-line-strong bg-white text-fg/70 transition-colors hover:text-fg"
        >
          <svg aria-hidden width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10 3L5 8l5 5" />
          </svg>
        </button>
        <div className="flex items-center gap-1.5">
          {stories.map((s, i) => (
            <button
              key={s.name}
              onClick={() => go(n + i)}
              aria-label={`Show story ${i + 1}`}
              aria-current={i === active}
              className={`h-1.5 rounded-full transition-[width,background-color] duration-500 ${i === active ? "w-6 bg-accent" : "w-1.5 bg-fg/15 hover:bg-fg/30"}`}
            />
          ))}
        </div>
        <button
          onClick={() => step(1)}
          aria-label="Next story"
          className="grid size-10 place-items-center rounded-full border border-line-strong bg-white text-fg/70 transition-colors hover:text-fg"
        >
          <svg aria-hidden width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 3l5 5-5 5" />
          </svg>
        </button>
      </div>
    </div>
  );
}
