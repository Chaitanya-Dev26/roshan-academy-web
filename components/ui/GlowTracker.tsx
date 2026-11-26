"use client";

import { useEffect } from "react";

/**
 * Feeds the cursor position to every [data-glow] card (as --gx/--gy relative to the card),
 * which drives the faint border glow defined in globals.css. One listener for the whole page.
 */
export default function GlowTracker() {
  useEffect(() => {
    if (!window.matchMedia("(hover: hover)").matches) return;
    let raf = 0;
    let x = -9999;
    let y = -9999;

    const update = () => {
      raf = 0;
      const vh = window.innerHeight;
      document.querySelectorAll<HTMLElement>("[data-glow]").forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.bottom < -300 || r.top > vh + 300) return;
        el.style.setProperty("--gx", `${x - r.left}px`);
        el.style.setProperty("--gy", `${y - r.top}px`);
      });
    };
    const request = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    const onMove = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      request();
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", request, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", request);
      cancelAnimationFrame(raf);
    };
  }, []);

  return null;
}
