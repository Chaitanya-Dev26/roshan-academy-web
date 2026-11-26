import type Lenis from "lenis";

// Shared Lenis instance + a simple lock counter so overlays (preloader, video modal)
// can pause scrolling even if they mount before Lenis is created.
let instance: Lenis | null = null;
let locks = 0;

export function setLenis(l: Lenis | null) {
  instance = l;
  if (l && locks > 0) l.stop();
}

export function lockScroll() {
  locks++;
  instance?.stop();
  document.documentElement.style.overflow = "hidden";
}

export function unlockScroll() {
  locks = Math.max(0, locks - 1);
  if (locks === 0) {
    instance?.start();
    document.documentElement.style.overflow = "";
  }
}
