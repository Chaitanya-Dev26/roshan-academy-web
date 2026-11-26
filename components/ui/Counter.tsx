"use client";

import { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const fmt = (n: number, decimals: number) =>
  n.toLocaleString("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

/** Number that counts up the first time it scrolls into view. Renders the final value on the server. */
export default function Counter({ value, decimals = 0, suffix = "" }: { value: number; decimals?: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.textContent = fmt(0, decimals);
    const obj = { v: 0 };
    const st = ScrollTrigger.create({
      trigger: el,
      start: "top 92%",
      once: true,
      onEnter: () =>
        gsap.to(obj, {
          v: value,
          duration: 2.2,
          ease: "power3.out",
          onUpdate: () => {
            el.textContent = fmt(obj.v, decimals);
          },
        }),
    });
    return () => {
      st.kill();
      el.textContent = fmt(value, decimals);
    };
  }, [value, decimals]);

  return (
    <span className="tabular-nums">
      <span ref={ref}>{fmt(value, decimals)}</span>
      {suffix}
    </span>
  );
}
