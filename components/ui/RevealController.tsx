"use client";

import { useLayoutEffect } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/** Fades/slides up every [data-reveal] element the first time it enters the viewport. */
export default function RevealController() {
  useLayoutEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const els = gsap.utils.toArray<HTMLElement>("[data-reveal]");
    gsap.set(els, { opacity: 0, y: 36 });
    const triggers = ScrollTrigger.batch(els, {
      start: "top 90%",
      once: true,
      onEnter: (batch) =>
        gsap.to(batch, { opacity: 1, y: 0, duration: 1.1, ease: "expo.out", stagger: 0.07, overwrite: true }),
    });
    return () => {
      triggers.forEach((t) => t.kill());
      gsap.set(els, { clearProps: "opacity,transform" });
    };
  }, []);

  return null;
}
