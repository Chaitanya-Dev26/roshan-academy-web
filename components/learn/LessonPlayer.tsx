"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { playerBus } from "@/lib/player-bus";
import { report } from "@/lib/report";

/**
 * Bunny Stream player in an iframe, controlled through Bunny's player.js
 * (https://bunny.net/docs/stream/playback-api.md) to save progress:
 * every 15 s of watching, on pause, when leaving the page, and "completed" at 90% or the end.
 */

type PlayerJs = {
  on(event: "ready" | "play" | "pause" | "ended", cb: () => void): void;
  on(event: "timeupdate", cb: (d: { seconds: number; duration: number }) => void): void;
  off(event: string): void;
  setCurrentTime(sec: number): void;
  play(): void;
  pause(): void;
};
declare global {
  interface Window {
    playerjs?: { Player: new (el: HTMLIFrameElement) => PlayerJs };
  }
}

const PLAYERJS_SRC = "https://assets.mediadelivery.net/playerjs/playerjs-latest.min.js";
const SAVE_EVERY_SEC = 15;
const COMPLETE_AT = 0.9;
/** A player that isn't there after this long probably won't come */
const GIVE_UP_SEC = 25;

let playerJsLoading: Promise<void> | null = null;
function loadPlayerJs() {
  if (window.playerjs) return Promise.resolve();
  playerJsLoading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = PLAYERJS_SRC;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      playerJsLoading = null;
      reject(new Error("player.js failed to load"));
    };
    document.head.appendChild(s);
  });
  return playerJsLoading;
}

function save(lessonId: string, positionSec: number, completed = false) {
  return fetch("/api/progress", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lessonId, positionSec, completed }),
    keepalive: true,
  }).catch(() => undefined);
}

export function LessonPlayer({
  src,
  lessonId,
  title,
  completed,
  watermark,
}: {
  src: string;
  lessonId: string;
  title: string;
  completed: boolean;
  /** Text shown faintly over the video (the student's email); omitted for admins or when turned off */
  watermark?: string;
}) {
  const router = useRouter();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  // Keep the first signed link: the page re-renders after "complete", and a new link would restart the video
  const [initialSrc] = useState(src);
  const doneRef = useRef(completed);

  useEffect(() => {
    doneRef.current = completed;
  }, [completed]);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    let cancelled = false;
    let player: PlayerJs | null = null;
    let current = 0;
    let lastSaved = -1;
    // Nothing counts until the video really plays. A saved position past the end (the video was replaced by a
    // shorter one) makes the player report "ended" on load, which used to mark the lesson as finished.
    let playing = false;
    let seen: number | null = null;
    let unregister = () => {};

    // Only seconds in which the page is in front count: browsers hold back hidden ones
    let waited = 0;
    const waiting = setInterval(() => {
      if (document.visibilityState !== "visible" || !navigator.onLine || ++waited < GIVE_UP_SEC) return;
      clearInterval(waiting);
      report({ what: "video", lessonId });
    }, 1000);

    const flush = () => {
      if (current > 0 && Math.abs(current - lastSaved) >= 1) {
        lastSaved = current;
        save(lessonId, current);
      }
    };
    const complete = () => {
      if (!playing || doneRef.current) return;
      doneRef.current = true;
      lastSaved = current;
      save(lessonId, current, true).then(() => router.refresh());
    };

    loadPlayerJs()
      .then(() => {
        if (cancelled || !window.playerjs) return;
        player = new window.playerjs.Player(iframe);
        player.on("ready", () => {
          clearInterval(waiting);
          // Let notes read the time and jump the video
          unregister = playerBus.register({
            time: () => current,
            seek: (sec) => {
              player?.setCurrentTime(sec);
              player?.play();
              iframe.scrollIntoView({ behavior: "smooth", block: "center" });
            },
          });
          player?.on("play", () => {
            playing = true;
          });
          player?.on("timeupdate", ({ seconds, duration }) => {
            // Also covers a "play" that came before we were listening: time moving forward is playing
            if (seen !== null && seconds > seen && seconds - seen < 2) playing = true;
            seen = seconds;
            if (!playing) return;
            current = seconds;
            if (duration > 0 && seconds / duration >= COMPLETE_AT) complete();
            else if (Math.abs(seconds - lastSaved) >= SAVE_EVERY_SEC) flush();
          });
          player?.on("pause", flush);
          player?.on("ended", complete);
        });
      })
      .catch(() => undefined); // The video still plays; only progress saving is lost

    const onHide = () => flush();
    window.addEventListener("pagehide", onHide);
    return () => {
      cancelled = true;
      clearInterval(waiting);
      unregister();
      window.removeEventListener("pagehide", onHide);
      flush();
      for (const e of ["play", "timeupdate", "pause", "ended", "ready"]) player?.off(e);
      // Going to another page only hides this one, so the video would keep playing, with sound
      if (iframe.contentWindow) player?.pause();
    };
  }, [lessonId, router]);

  return (
    <div className="relative overflow-hidden bg-black">
      <iframe
        ref={iframeRef}
        src={initialSrc}
        title={title}
        className="block aspect-video w-full border-0"
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        referrerPolicy="strict-origin-when-cross-origin"
      />
      {watermark && <Watermark text={watermark} />}
    </div>
  );
}

/** Spots the watermark moves between (percent of the player), clear of the centre and the control bar */
const SPOTS = [
  { top: 8, left: 6 },
  { top: 12, left: 62 },
  { top: 42, left: 10 },
  { top: 38, left: 58 },
  { top: 66, left: 30 },
  { top: 20, left: 34 },
];
const MOVE_EVERY_MS = 20_000;

/** Faint, moving email over the video. pointer-events-none so it never blocks the player's controls. */
function Watermark({ text }: { text: string }) {
  const [spot, setSpot] = useState(0);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    let fade: ReturnType<typeof setTimeout>;
    const id = setInterval(() => {
      setVisible(false);
      fade = setTimeout(() => {
        setSpot((s) => (s + 1 + Math.floor(Math.random() * (SPOTS.length - 1))) % SPOTS.length);
        setVisible(true);
      }, 700);
    }, MOVE_EVERY_MS);
    return () => {
      clearInterval(id);
      clearTimeout(fade);
    };
  }, []);

  const { top, left } = SPOTS[spot]!;
  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute select-none text-[12px] tracking-wide text-white transition-opacity duration-700 ${
        visible ? "opacity-25" : "opacity-0"
      }`}
      style={{ top: `${top}%`, left: `${left}%`, textShadow: "0 1px 2px rgba(0,0,0,0.6)" }}
    >
      {text}
    </span>
  );
}
