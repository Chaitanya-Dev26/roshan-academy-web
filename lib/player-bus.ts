/**
 * A tiny shared handle on the lesson video, so the notes form can read the current time and a note's
 * timestamp can jump the video there. Client-only; the player registers itself while mounted.
 */

type Handle = { time: () => number; seek: (sec: number) => void };

let handle: Handle | null = null;
const listeners = new Set<() => void>();

export const playerBus = {
  register(h: Handle) {
    handle = h;
    listeners.forEach((l) => l());
    return () => {
      if (handle === h) handle = null;
      listeners.forEach((l) => l());
    };
  },
  /** Seconds into the video, or null when no player is on the page */
  time: () => (handle ? Math.floor(handle.time()) : null),
  seek: (sec: number) => handle?.seek(sec),
  available: () => handle !== null,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};
