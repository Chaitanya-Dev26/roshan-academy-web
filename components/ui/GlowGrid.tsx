"use client";

import { useEffect, useRef } from "react";

type Props = {
  /** Box size in px */
  cell?: number;
  /** Radius of the cursor glow in px */
  radius?: number;
  /** Occasionally light up one random box, very faintly */
  pulse?: boolean;
  className?: string;
};

/**
 * Minimal grid of thin box lines. Borders near the cursor glow very slightly.
 * Pointer is tracked on window, so text layered on top never blocks it.
 */
export default function GlowGrid({ cell = 84, radius = 240, pulse = true, className = "" }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const pulseEl = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let inView = false;
    let raf = 0;
    let px = -9999;
    let py = -9999;

    // Centre the grid so a line always runs through the middle of the section
    const layout = () => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--ox", `${(r.width / 2) % cell}px`);
      el.style.setProperty("--oy", `${(r.height / 2) % cell}px`);
    };
    const apply = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${px - r.left}px`);
      el.style.setProperty("--my", `${py - r.top}px`);
    };
    const request = () => {
      if (inView && !raf) raf = requestAnimationFrame(apply);
    };
    const onMove = (e: PointerEvent) => {
      px = e.clientX;
      py = e.clientY;
      el.style.setProperty("--on", "1");
      request();
    };
    const onOut = (e: PointerEvent) => {
      if (!e.relatedTarget) el.style.setProperty("--on", "0"); // pointer left the window
    };

    layout();
    const ro = new ResizeObserver(layout);
    ro.observe(el);
    const io = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      request();
    });
    io.observe(el);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", request, { passive: true });
    document.addEventListener("pointerout", onOut);

    let timer: ReturnType<typeof setInterval> | undefined;
    const p = pulseEl.current;
    if (pulse && !reduce && p) {
      timer = setInterval(() => {
        if (!inView) return;
        const r = el.getBoundingClientRect();
        const ox = (r.width / 2) % cell;
        const oy = (r.height / 2) % cell;
        const cols = Math.floor((r.width - ox) / cell);
        const rows = Math.floor((r.height - oy) / cell);
        // Stay in the central area where the grid is visible (edges fade out)
        const c = Math.floor(cols * (0.2 + Math.random() * 0.6));
        const rr = Math.floor(rows * (0.15 + Math.random() * 0.6));
        p.style.transform = `translate(${ox + c * cell}px, ${oy + rr * cell}px)`;
        p.classList.remove("is-on");
        void p.offsetWidth; // restart the CSS animation
        p.classList.add("is-on");
      }, 1800);
    }

    return () => {
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", request);
      document.removeEventListener("pointerout", onOut);
      if (timer) clearInterval(timer);
      cancelAnimationFrame(raf);
    };
  }, [cell, pulse]);

  return (
    <div
      ref={root}
      aria-hidden
      className={`glow-grid ${className}`}
      style={{ "--cell": `${cell}px`, "--r": `${radius}px` } as React.CSSProperties}
    >
      <div className="glow-grid__fade">
        <div className="glow-grid__lines" />
        <div className="glow-grid__glow" />
        {pulse && <div ref={pulseEl} className="glow-grid__pulse" />}
      </div>
    </div>
  );
}
