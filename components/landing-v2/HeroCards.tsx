"use client";

import { useEffect, useState } from "react";

/*
 * The two cards at the bottom of the hero: "the tip" (left) vs "the plan" (right).
 * The channel name is made up and must not look like any real channel.
 */

/** Counts up every `ms`; stays at 0 for visitors who ask for reduced motion */
function useTick(ms: number) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setTick((t) => t + 1), ms);
    return () => clearInterval(id);
  }, [ms]);
  return tick;
}

/** Positions a card in the bottom-left or bottom-right corner of the hero, tilted, with the rise-in animation */
function Slot({
  side,
  children,
}: {
  side: "left" | "right";
  children: React.ReactNode;
}) {
  return (
    <figure
      className={`absolute bottom-[-14px] w-[188px] sm:w-[300px] lg:w-[350px] ${
        side === "left"
          ? "v2-card-left left-[26px] origin-bottom-left sm:left-[3%] xl:left-[6%]"
          : "v2-card-right right-[2px] origin-bottom-right sm:right-[3%] xl:right-[6%]"
      }`}
    >
      {children}
    </figure>
  );
}

const card =
  "relative overflow-hidden rounded-2xl border border-line bg-white shadow-[0_30px_60px_-24px_rgba(16,24,40,0.35)]";

function Check({ on, className = "" }: { on: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      className={`grid size-4 shrink-0 place-items-center rounded-[5px] border transition-colors duration-300 ${
        on
          ? "border-accent bg-accent text-white"
          : "border-line-strong bg-white text-transparent"
      } ${className}`}
    >
      <svg
        width="9"
        height="9"
        viewBox="0 0 8 8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M1.6 4.2l1.6 1.6L6.4 2.4" />
      </svg>
    </span>
  );
}

function TipMessage() {
  const tick = useTick(1400);
  const views = 2412 + tick * 7;
  return (
    <div className="relative">
      {/* An older message peeking out behind */}
      <div
        aria-hidden
        className="absolute inset-x-4 -top-3 h-10 rounded-2xl border border-line bg-white/70"
      />
      <div className={card}>
        <div className="flex items-center gap-2.5 border-b border-line px-3 py-2.5 sm:px-4">
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-fg text-[11px] font-semibold text-white sm:size-8">
            JC
          </span>
          <div className="min-w-0">
            <p className="truncate text-[12px] font-semibold sm:text-[13.5px]">
              Jackpot Calls 💯
            </p>
            <p className="text-[10px] text-muted sm:text-[11px]">
              48,213 subscribers
            </p>
          </div>
        </div>
        <div className="bg-surface-2 px-2.5 py-3 sm:px-3.5 sm:py-3.5">
          <div className="rounded-2xl rounded-bl-md border border-line bg-white px-3 py-2.5 text-[11.5px] leading-snug sm:text-[13px]">
            <p className="text-[10px] font-medium text-accent sm:text-[11px]">
              Forwarded from Jackpot Calls
            </p>
            <p className="mt-1.5 font-semibold">🚀 BANKNIFTY 48000 CE</p>
            <p>BUY NOW @ 120 🔥</p>
            <p>Target 200++ 🎯</p>
            <p className="max-sm:hidden">Jaldi karo, last chance!!</p>
            <p className="mt-1.5 flex items-center justify-end gap-1.5 text-[10px] text-muted tabular-nums">
              <svg
                aria-hidden
                width="11"
                height="11"
                viewBox="0 0 12 12"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.2"
              >
                <path d="M1 6s1.8-3.5 5-3.5S11 6 11 6 9.2 9.5 6 9.5 1 6 1 6z" />
                <circle cx="6" cy="6" r="1.5" />
              </svg>
              {(views / 1000).toFixed(1)}K · 10:42 AM
            </p>
          </div>
        </div>
        <p className="flex items-center gap-1.5 border-t border-line px-3 py-2 text-[10px] text-muted sm:px-4 sm:text-[11px]">
          <span className="size-1.5 rounded-full bg-down" />
          No stop-loss
          <span className="max-sm:hidden"> · No size · No reason</span>
        </p>
      </div>
    </div>
  );
}

function PlanTicket() {
  const tick = useTick(2600);
  const checked = tick % 3 !== 0 || tick === 0;
  const rows: [string, string, boolean?][] = [
    ["Setup", "Breakout retest", true],
    ["Entry", "22,410"],
    ["Stop-loss", "22,350"],
    ["Target", "22,530"],
    ["Risk", "1% · ₹5,000", true],
  ];
  return (
    <div className={card}>
      <div className="flex items-start justify-between gap-3 border-b border-line px-3 py-2.5 sm:px-4 sm:py-3">
        <div>
          <p className="v2-display text-[13px] font-semibold sm:text-[15px]">
            Trade plan
          </p>
          <p className="text-[10px] text-muted sm:text-[11px]">
            NIFTY 50 · 15m · 9:52 AM
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-md border border-line px-1.5 py-0.5 text-[10px] font-medium sm:text-[11px]">
          <svg
            aria-hidden
            width="10"
            height="10"
            viewBox="0 0 12 12"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-up"
          >
            <path d="M3 9l6-6M4.5 3H9v4.5" />
          </svg>
          Long
        </span>
      </div>

      <dl className="space-y-1.5 px-3 py-2.5 text-[11.5px] sm:px-4 sm:py-3 sm:text-[12.5px]">
        {rows.map(([k, v, wide]) => (
          <div
            key={k}
            className={`flex justify-between gap-3 ${wide ? "max-sm:hidden" : ""}`}
          >
            <dt className="text-muted">{k}</dt>
            <dd className="font-medium tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>

      {/* Risk : reward bar */}
      <div className="px-3 pb-3 max-sm:hidden sm:px-4">
        <div className="flex h-1.5 overflow-hidden rounded-full">
          <span className="w-1/3 bg-fg/20" />
          <span className="w-px bg-white" />
          <span className="flex-1 bg-accent" />
        </div>
        <div className="mt-1 flex justify-between text-[10px] text-muted">
          <span>Stop · 1R</span>
          <span>Target · 2R</span>
        </div>
      </div>

      <div className="flex items-center gap-2 border-t border-line px-3 py-2 text-[10.5px] sm:px-4 sm:py-2.5 sm:text-[12px]">
        <Check on={checked} />
        Plan written before entry
      </div>
    </div>
  );
}

/** The two hero cards: a forwarded tip on the left, a written trade plan on the right */
export default function HeroCards() {
  return (
    <>
      <Slot side="left">
        <TipMessage />
      </Slot>
      <Slot side="right">
        <PlanTicket />
      </Slot>
    </>
  );
}
