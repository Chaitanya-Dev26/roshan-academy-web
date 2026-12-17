"use client";

import { useSyncExternalStore } from "react";

// NSE equity session, Monday to Friday, India time. Exchange holidays are not included.
const PRE_OPEN = 9 * 60; // 09:00
const OPEN = 9 * 60 + 15; // 09:15
const CLOSE = 15 * 60 + 30; // 15:30

const parts = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  weekday: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Time in India, ticking every 10 seconds; 0 during server render so the markup matches */
function subscribe(onChange: () => void) {
  const id = setInterval(onChange, 10_000);
  return () => clearInterval(id);
}
const now = () => Math.floor(Date.now() / 10_000) * 10_000;

function statusAt(ms: number) {
  const p = Object.fromEntries(parts.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  const day = DAYS.indexOf(p.weekday);
  const min = Number(p.hour) * 60 + Number(p.minute);
  const weekday = day >= 1 && day <= 5;
  const clock = `${p.hour}:${p.minute}`;

  if (weekday && min >= OPEN && min < CLOSE) return { state: "open" as const, clock, note: "closes 15:30" };
  if (weekday && min >= PRE_OPEN && min < OPEN) return { state: "pre" as const, clock, note: "opens 9:15" };
  if (weekday && min < PRE_OPEN) return { state: "closed" as const, clock, note: "opens 9:15" };
  // After the close, or at the weekend
  const next = day === 5 || day === 6 || day === 0 ? "opens Monday 9:15" : "opens tomorrow 9:15";
  return { state: "closed" as const, clock, note: next };
}

/** Quiet "NSE open · 14:32 IST" line for the hero */
export default function MarketStatus({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  const ms = useSyncExternalStore(subscribe, now, () => 0);
  if (!ms) return <p aria-hidden className={`h-5 ${className}`} />;
  const s = statusAt(ms);
  const label = s.state === "open" ? "NSE is open" : s.state === "pre" ? "NSE pre-open" : "NSE is closed";

  return (
    <p className={`flex h-5 items-center gap-2.5 whitespace-nowrap text-[13px] text-fg/60 ${className}`}>
      <span aria-hidden className="relative flex size-2">
        {s.state === "open" && <span className="absolute inset-0 animate-ping rounded-full bg-up/60 [animation-duration:2.4s]" />}
        <span className={`relative size-2 rounded-full ${s.state === "open" ? "bg-up" : s.state === "pre" ? "bg-[#f5b544]" : "bg-muted"}`} />
      </span>
      <span className="text-fg/85">{label}</span>
      <span aria-hidden className={`text-muted ${compact ? "max-sm:hidden" : ""}`}>·</span>
      <span className={compact ? "max-sm:hidden" : ""}>{s.note}</span>
      <span aria-hidden className="text-muted">·</span>
      <time className="font-mono tabular-nums">{s.clock} IST</time>
    </p>
  );
}
