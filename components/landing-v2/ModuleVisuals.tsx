"use client";

import { useEffect, useState } from "react";
import Avatar, { mentorPhoto, photoFor } from "./Avatar";

/* Small looping pictures for the six curriculum cards. Motion stops for visitors who ask for reduced motion. */

/** A counter that goes up every `ms`; stays at 0 when reduced motion is on */
function useTick(ms: number) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setTick((t) => t + 1), ms);
    return () => clearInterval(id);
  }, [ms]);
  return tick;
}

/* ------------------------------------------------------------ chart helpers */

type Candle = [open: number, close: number, high: number, low: number];

function makeY(candles: Candle[], top: number, bottom: number) {
  const hi = Math.max(...candles.map((c) => c[2]));
  const lo = Math.min(...candles.map((c) => c[3]));
  return (v: number) => bottom - ((v - lo) / (hi - lo)) * (bottom - top);
}

const visualBox = "relative overflow-hidden rounded-2xl border border-line bg-surface-2/70";

/* ------------------------------------------------------------ 1. foundations */

const timeframes = ["5m", "15m", "1H", "1D"];
const orderTypes = ["Market", "Limit", "Stop-loss"];
const prices = [1842.5, 1843.1, 1842.8, 1844.2, 1843.6, 1845.05, 1844.4, 1843.9];

function FoundationsVisual() {
  const tick = useTick(1600);
  const price = prices[tick % prices.length];
  const prev = prices[(tick + prices.length - 1) % prices.length];
  const up = tick === 0 || price >= prev;

  return (
    <div className={`${visualBox} flex h-48 flex-col justify-center gap-4 p-5`}>
      <div className="flex w-max gap-1 rounded-full border border-line bg-white p-1 text-[12px] font-medium">
        {timeframes.map((t, i) => (
          <span
            key={t}
            className={`rounded-full px-3 py-1 transition-colors duration-500 ${i === tick % timeframes.length ? "bg-fg text-white" : "text-muted"}`}
          >
            {t}
          </span>
        ))}
      </div>
      <div className="rounded-xl border border-line bg-white p-3 shadow-[0_8px_24px_-14px_rgba(16,24,40,0.3)]">
        <div className="flex gap-1.5 text-[11px] font-medium">
          {orderTypes.map((t, i) => (
            <span
              key={t}
              className={`rounded-md px-2 py-1 transition-colors duration-500 ${
                i === Math.floor(tick / 2) % orderTypes.length ? "bg-accent/10 text-accent" : "bg-surface-2 text-muted"
              }`}
            >
              {t}
            </span>
          ))}
        </div>
        <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px]">
          <div>
            <p className="text-muted">Qty</p>
            <p className="font-semibold">25</p>
          </div>
          <div>
            <p className="text-muted">Price</p>
            <p key={tick} className="v2-pop flex items-center gap-1 font-semibold">
              ₹{price.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              <span className={up ? "text-up" : "text-down"} aria-hidden>
                {up ? "▲" : "▼"}
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ real-looking chart data */

/** Small seeded random generator, so the "random" candles are the same on every load */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Candles that follow a hand-drawn path (bar index -> price on a 0-100 scale) with natural noise:
 * every open is the previous close, bodies and wicks vary, and now and then a wick is long.
 */
function series(points: [number, number][], n: number, seed: number, noise = 1.7): Candle[] {
  const r = seeded(seed);
  const path = Array.from({ length: n }, (_, i) => {
    const k = points.findIndex(([x]) => x >= i);
    if (k <= 0) return points[Math.max(k, 0)][1];
    const [x0, y0] = points[k - 1];
    const [x1, y1] = points[k];
    const t = (i - x0) / (x1 - x0);
    return y0 + (y1 - y0) * ((1 - Math.cos(Math.PI * t)) / 2);
  });
  let prev = path[0] - 0.6;
  return path.map((p) => {
    const o = prev;
    const c = p + (r() - 0.5) * noise * 2;
    const up = r() * noise * (r() < 0.12 ? 2.6 : 0.9);
    const down = r() * noise * (r() < 0.12 ? 2.6 : 0.9);
    prev = c;
    return [o, c, Math.max(o, c) + up, Math.min(o, c) - down];
  });
}

/** Highest high (or lowest low) within two bars of `i`, so labels sit on the real swing */
function swing(candles: Candle[], i: number, kind: "high" | "low") {
  let best = i;
  for (let j = Math.max(0, i - 2); j <= Math.min(candles.length - 1, i + 2); j++) {
    if (kind === "high" ? candles[j][2] > candles[best][2] : candles[j][3] < candles[best][3]) best = j;
  }
  return { i: best, v: kind === "high" ? candles[best][2] : candles[best][3] };
}

/** Bar replay: candles print one by one, the full chart holds, then it starts again. Full chart under reduced motion. */
function useReplay(n: number, hold = 30) {
  const tick = useTick(120);
  return Math.min((tick + n) % (n + hold), n);
}

const ink = "#0b1230";

/** One candle in a single ink colour: hollow when price rose, solid when it fell */
function InkCandle({ c: [o, c, h, l], x, y, w, on }: { c: Candle; x: number; y: (v: number) => number; w: number; on: boolean }) {
  const top = y(Math.max(o, c));
  return (
    <g style={{ opacity: on ? 1 : 0, transition: "opacity 0.25s" }}>
      <line x1={x} x2={x} y1={y(h)} y2={y(l)} stroke={ink} strokeWidth="1" />
      <rect x={x - w / 2} y={top} width={w} height={Math.max(y(Math.min(o, c)) - top, 1.2)} rx="0.8" fill={c >= o ? "#fff" : ink} stroke={ink} strokeWidth="1" />
    </g>
  );
}

/** Faint price grid with labels on the right edge, like a charting app (levels at fixed fractions of the range) */
function PriceScale({
  lo,
  hi,
  y,
  width,
  bottom = 192,
  label,
  avoid,
}: {
  lo: number;
  hi: number;
  y: (v: number) => number;
  width: number;
  bottom?: number;
  label: (v: number) => string;
  /** y of the last-price marker: a scale label right under it is hidden */
  avoid?: number;
}) {
  return (
    <>
      {[0.15, 0.4, 0.65, 0.9].map((f) => {
        const v = lo + (hi - lo) * f;
        return (
          <g key={f}>
            <line x1="0" x2={width - 52} y1={y(v)} y2={y(v)} stroke="rgba(16,24,40,0.06)" />
            {(avoid === undefined || Math.abs(y(v) - avoid) > 14) && (
              <text x={width - 46} y={y(v) + 3.5} fontSize="10.5" fill="#667085" fontFamily="inherit">
                {label(v)}
              </text>
            )}
          </g>
        );
      })}
      <line x1={width - 52} x2={width - 52} y1="0" y2={bottom} stroke="rgba(16,24,40,0.08)" />
    </>
  );
}

/** Last price marker on the scale */
function LastPrice({ v, y, width, label }: { v: number; y: (v: number) => number; width: number; label: string }) {
  return (
    <g>
      <rect x={width - 50} y={y(v) - 9} width="49" height="18" rx="3" fill={ink} />
      <text x={width - 45} y={y(v) + 4} fontSize="10.5" fontWeight="600" fill="#fff" fontFamily="inherit">
        {label}
      </text>
    </g>
  );
}

/** Solid label pill drawn on the chart */
function Pill({ x, y, text, tone = "accent" }: { x: number; y: number; text: string; tone?: "accent" | "ink" }) {
  const w = text.length * 6.2 + 16;
  return (
    <g>
      <rect x={x - w / 2} y={y - 9} width={w} height="18" rx="9" fill={tone === "accent" ? "var(--accent)" : ink} />
      <text x={x} y={y + 4} fontSize="11" fontWeight="600" fill="#fff" textAnchor="middle" fontFamily="inherit">
        {text}
      </text>
    </g>
  );
}

function ChartTags({ children }: { children: React.ReactNode }) {
  return <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5 text-[11px]">{children}</div>;
}

const tagClass = "inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-2.5 py-1 font-semibold";

const rangeOf = (candles: Candle[]) => ({ lo: Math.min(...candles.map((c) => c[3])), hi: Math.max(...candles.map((c) => c[2])) });

/* ------------------------------------------------------------ 2. price action: market structure */

// Uptrend: each pull-back holds above the last one (higher low), each push makes a new high (higher high)
const ms = series(
  [
    [0, 24], [6, 40], [10, 31], [16, 52], [21, 42], [28, 64], [33, 53], [38, 70], [43, 79],
  ],
  44,
  7,
  3,
);
// The last higher low is a clear hammer: small body near the top, long lower wick
{
  const base = Math.min(ms[33][0], ms[33][1]);
  ms[33] = [base, base + 2, base + 2.6, base - 6.5];
}
const msSwings = [
  { ...swing(ms, 10, "low"), label: "HL" },
  { ...swing(ms, 16, "high"), label: "HH" },
  { ...swing(ms, 21, "low"), label: "HL" },
  { ...swing(ms, 28, "high"), label: "HH" },
  { ...swing(ms, 33, "low"), label: "HL" },
];
const msStart = swing(ms, 6, "high");
const lastHigh = msSwings[3];
const bosAt = ms.findIndex((c, i) => i > lastHigh.i && c[1] > lastHigh.v);
const msRange = rangeOf(ms);

function PriceActionVisual() {
  const W = 860;
  const n = ms.length;
  const step = (W - 76) / n;
  const x = (i: number) => 14 + i * step;
  const y = makeY(ms, 48, 176);
  const shown = useReplay(n);
  const price = (v: number) => Math.round(22000 + v * 8).toLocaleString("en-IN");
  const zig = [{ i: msStart.i, v: msStart.v }, ...msSwings].filter((p) => p.i < shown);
  const last = ms[Math.max(shown - 1, 0)];
  return (
    <div className={`${visualBox} h-48`}>
      <svg viewBox={`0 0 ${W} 192`} preserveAspectRatio="xMaxYMid slice" className="h-full w-full" aria-hidden>
        <PriceScale {...msRange} y={y} width={W} label={price} avoid={y(last[1])} />

        {/* Swing line through the structure points */}
        {zig.length > 1 && (
          <polyline points={zig.map((p) => `${x(p.i)},${y(p.v)}`).join(" ")} fill="none" stroke="var(--accent)" strokeWidth="1.4" strokeOpacity="0.5" strokeLinejoin="round" />
        )}

        {/* Break of structure: a close above the last higher high */}
        {bosAt > 0 && shown > bosAt && (
          <g>
            <line x1={x(lastHigh.i)} x2={x(bosAt) + 10} y1={y(lastHigh.v)} y2={y(lastHigh.v)} stroke="var(--accent)" strokeDasharray="4 3" />
            <Pill x={(x(lastHigh.i) + x(bosAt)) / 2 + 6} y={y(lastHigh.v) - 13} text="Break of structure" />
          </g>
        )}

        {ms.map((c, i) => (
          <InkCandle key={i} c={c} x={x(i)} y={y} w={step * 0.62} on={i < shown} />
        ))}

        {msSwings.map(
          (sw) =>
            shown > sw.i + 1 && (
              <text key={sw.i} x={x(sw.i)} y={sw.label === "HH" ? y(sw.v) - 8 : y(sw.v) + 16} fontSize="11.5" fontWeight="700" fill="var(--accent)" textAnchor="middle" fontFamily="inherit">
                {sw.label}
              </text>
            ),
        )}

        <LastPrice v={last[1]} y={y} width={W} label={price(last[1])} />
      </svg>
      <ChartTags>
        <span className={tagClass}>
          <span className="size-1.5 rounded-full bg-accent" /> Market structure
        </span>
        <span className="rounded-full bg-white/70 px-2 py-1 font-medium text-muted max-sm:hidden">NIFTY 50 · 15m</span>
      </ChartTags>
      {/* Key for the labels, for anyone new to the terms */}
      <p className="absolute bottom-2.5 left-3 rounded-full bg-white/80 px-2.5 py-1 text-[11px] text-muted backdrop-blur">
        <b className="font-semibold text-accent">HH</b> higher high · <b className="font-semibold text-accent">HL</b> higher low
      </p>
    </div>
  );
}

/* ------------------------------------------------------------ 3. technical analysis: setup scanner */

/** Tiny price line with two moving averages under it: price is above both */
function TrendSpark() {
  return (
    <svg width="56" height="18" viewBox="0 0 56 18" fill="none" aria-hidden>
      <path d="M1 15 C10 14 18 12 27 10 S44 6 55 4" stroke={ink} strokeOpacity="0.25" strokeWidth="1.2" />
      <path d="M1 13 C10 11 18 9 27 7 S44 4 55 2" stroke="var(--accent)" strokeWidth="1.4" />
      <path d="M1 10 L8 8 L13 9 L20 5 L26 6 L33 3 L40 4 L47 1.5 L55 1" stroke={ink} strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
}

/** RSI gauge: 0 to 100, healthy zone 40 to 70 shaded, marker at the reading */
function RsiGauge({ value }: { value: number }) {
  return (
    <span aria-hidden className="relative block h-1.5 w-14 rounded-full bg-fg/10">
      <span className="absolute inset-y-0 left-[40%] w-[30%] bg-accent/20" />
      <span className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-accent shadow" style={{ left: `${value}%` }} />
    </span>
  );
}

/** Volume bars: the last one is well above the dashed average */
function VolumeSpark() {
  const bars = [6, 8, 5, 7, 6, 9, 15];
  return (
    <svg width="56" height="18" viewBox="0 0 56 18" aria-hidden>
      <line x1="0" x2="56" y1="10.5" y2="10.5" stroke={ink} strokeOpacity="0.3" strokeDasharray="2 2" />
      {bars.map((h, i) => (
        <rect key={i} x={i * 8 + 1} y={18 - h} width="5" height={h} rx="1" fill={i === bars.length - 1 ? "var(--accent)" : ink} fillOpacity={i === bars.length - 1 ? 1 : 0.18} />
      ))}
    </svg>
  );
}

const checksList = [
  { k: "Trend", v: "Above 20 & 50 EMA", viz: <TrendSpark /> },
  { k: "Momentum", v: "RSI 58", viz: <RsiGauge value={58} /> },
  { k: "Volume", v: "1.4× average", viz: <VolumeSpark /> },
];

/** Three indicator checks tick on in turn, then the setup is confirmed */
function TechnicalVisual() {
  const tick = useTick(900);
  // Start complete; then loop: 0, 1, 2, 3 ticked, hold, repeat
  const done = tick === 0 ? 3 : Math.min(tick % 7, 3);
  const ready = done === 3;
  return (
    <div className={`${visualBox} flex h-48 flex-col justify-between p-3.5 sm:p-4`}>
      <div className="flex items-center justify-between text-[12px]">
        <span className="flex items-center gap-2">
          <span className="font-semibold">Setup scanner</span>
          <span className="text-muted">RELIANCE · 1h</span>
        </span>
        <span className="flex items-center gap-1.5 text-muted">
          <span className={`size-1.5 rounded-full ${ready ? "bg-accent" : "animate-pulse bg-fg/30"}`} />
          {ready ? "Done" : "Scanning"}
        </span>
      </div>

      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
        {checksList.map((c, i) => {
          const on = i < done;
          return (
            <li key={c.k} className="flex items-center gap-3 px-3 py-[7px] text-[12.5px]">
              <span className="w-[4.5rem] shrink-0 text-muted">{c.k}</span>
              <span className={`w-0 flex-1 truncate font-medium transition-colors duration-300 ${on ? "text-fg" : "text-fg/35"}`}>{c.v}</span>
              <span className={`transition-opacity duration-300 max-sm:hidden ${on ? "opacity-100" : "opacity-30"}`}>{c.viz}</span>
              <span
                aria-hidden
                className={`grid size-[18px] shrink-0 place-items-center rounded-full transition-colors duration-300 ${on ? "bg-accent text-white" : "bg-fg/8 text-transparent"}`}
              >
                <svg width="9" height="9" viewBox="0 0 8 8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M1.6 4.2l1.6 1.6L6.4 2.4" />
                </svg>
              </span>
            </li>
          );
        })}
      </ul>

      <div className="flex items-center gap-3 text-[12px]">
        <span className={`font-semibold transition-colors ${ready ? "text-accent" : "text-muted"}`}>{ready ? "Setup confirmed" : "Checking the setup"}</span>
        <span className="h-1 flex-1 overflow-hidden rounded-full bg-fg/10">
          <span className="block h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${(done / 3) * 100}%` }} />
        </span>
        <span className="tabular-nums text-muted">{done} of 3</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ 4. risk */

// Same ₹5,000 risk every time: a wider stop simply means fewer shares
const stops = [28, 40, 20];

function RiskVisual() {
  const tick = useTick(2400);
  const stop = stops[tick % stops.length];
  const qty = Math.floor(5000 / stop);
  const rows: [string, string, boolean][] = [
    ["Capital", "₹5,00,000", false],
    ["Risk per trade", "1%", false],
    ["Stop distance", `₹${stop}`, true],
  ];
  return (
    <div className={`${visualBox} flex h-48 items-center gap-4 p-5`}>
      <dl className="flex-1 space-y-2 text-[12px]">
        {rows.map(([k, v, changes]) => (
          <div
            key={k}
            className={`flex items-center justify-between rounded-lg border bg-white px-3 py-2 transition-colors duration-500 ${
              changes && tick > 0 ? "border-accent/40" : "border-line"
            }`}
          >
            <dt className="text-muted">{k}</dt>
            <dd key={changes ? stop : undefined} className={`font-semibold ${changes ? "v2-pop" : ""}`}>
              {v}
            </dd>
          </div>
        ))}
      </dl>
      <div className="w-[42%] rounded-xl bg-accent p-4 text-white shadow-[0_12px_30px_-12px_rgba(47,91,255,0.8)]">
        <p className="text-[11px] text-white/70">Buy</p>
        <p key={qty} className="v2-pop v2-display text-[28px] font-semibold leading-none">
          {qty}
        </p>
        <p className="mt-0.5 text-[11px] text-white/70">shares</p>
        <div className="mt-3 border-t border-white/20 pt-2 text-[11px]">
          <span className="text-white/70">Max loss </span>
          <span className="font-semibold">₹5,000</span>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ 5. psychology */

const rules = ["Setup matches my plan", "Stop-loss placed", "Risk under 1%", "No trade after 2 losses"];

function PsychologyVisual() {
  const tick = useTick(900);
  // 0 = nothing ticked, 1..4 = rules ticked one by one, then hold "ready" for a few beats
  const step = tick === 0 ? rules.length + 1 : tick % (rules.length + 4);
  const ready = step > rules.length;
  return (
    <div className={`${visualBox} flex h-48 flex-col justify-center p-5`}>
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-semibold text-muted">Before every trade</p>
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors duration-300 ${
            ready ? "bg-up/12 text-[#0b8a51]" : "bg-white text-muted"
          }`}
        >
          {ready ? "Ready to trade" : "Checking…"}
        </span>
      </div>
      <ul className="mt-2.5 space-y-1.5">
        {rules.map((r, i) => {
          const done = i < step;
          return (
            <li key={r} className="flex items-center gap-2.5 text-[12.5px]">
              <span
                className={`grid size-4 shrink-0 place-items-center rounded-[5px] transition-colors duration-300 ${
                  done ? "bg-up text-white" : "border border-line-strong bg-white"
                }`}
                aria-hidden
              >
                {done && (
                  <svg width="9" height="9" viewBox="0 0 8 8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="v2-pop">
                    <path d="M1.6 4.2l1.6 1.6L6.4 2.4" />
                  </svg>
                )}
              </span>
              <span className={`transition-colors duration-300 ${done ? "text-fg" : "text-muted"}`}>{r}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------ 6. live */

const liveCandles: Candle[] = [
  [40, 43, 45, 38], [43, 41, 44, 39], [41, 45, 47, 40], [45, 44, 47, 42], [44, 48, 50, 43], [48, 46, 49, 44],
  [46, 50, 51, 45], [50, 49, 52, 47], [49, 51, 52, 48], [51, 49, 52, 47], [49, 52, 52.5, 48], [52, 50, 52.5, 49],
  [50, 56, 57, 49], [56, 55, 58, 53], [55, 59, 61, 54], [59, 58, 61, 56], [58, 62, 64, 57], [62, 61, 64, 59],
];

const chat = [
  { name: "Priya K.", text: "Where does the stop go here?" },
  { name: "Rahul M.", text: "So we wait for the retest?" },
  { name: "Sneha T.", text: "Risk first, got it." },
];

function MicOff() {
  return (
    <svg width="9" height="9" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
      <path d="M4.5 4.8V3.5a1.5 1.5 0 013 0V6M3 6a3 3 0 005 2.2M6 9v1.8M2 2l8 8" />
    </svg>
  );
}

function Tile({ name, speaking, className = "" }: { name: string; speaking?: boolean; className?: string }) {
  return (
    <div className={`relative grid place-items-center overflow-hidden rounded-md bg-[#e3e8f4] ${speaking ? "ring-2 ring-accent" : ""} ${className}`}>
      {/* Camera off: round profile photo in the middle of the tile */}
      <Avatar
        name={name}
        src={name === "Roshan" ? mentorPhoto : photoFor(name)}
        className={`size-6 bg-white text-[8px] ${speaking ? "ring-2 ring-accent/30 ring-offset-1 ring-offset-[#e3e8f4]" : ""}`}
        imgClassName="origin-[50%_30%] scale-[1.6] object-[50%_15%]"
      />
      <span className="absolute bottom-1 left-1 flex items-center gap-1 rounded bg-black/55 px-1 py-px text-[8.5px] font-medium text-white">
        {speaking ? (
          <span className="flex h-2 items-end gap-px" aria-hidden>
            {[0, 1, 2].map((i) => (
              <span key={i} className="v2-wave w-px rounded-full bg-white" style={{ height: "100%", animationDelay: `${i * -0.3}s`, animationDuration: "0.9s" }} />
            ))}
          </span>
        ) : (
          <MicOff />
        )}
        {name.split(" ")[0]}
      </span>
    </div>
  );
}

function CallButton({ children, label, on }: { children: React.ReactNode; label: string; on?: boolean }) {
  return (
    <span className={`flex items-center gap-1 rounded-md px-1.5 py-1 text-[9px] font-medium ${on ? "bg-accent/10 text-accent" : "text-fg/70"}`}>
      {children}
      <span className="max-sm:hidden">{label}</span>
    </span>
  );
}

/** A live class on a video call: Roshan shares his chart, students watch and ask in the chat */
function LiveVisual() {
  const tick = useTick(1000);
  const seconds = 42 * 60 + 18 + tick;
  const message = chat[Math.floor(tick / 3) % chat.length];
  const y = makeY(liveCandles, 34, 104);
  const breakout = y(52.5);
  return (
    <div aria-hidden className={`${visualBox} flex h-48 flex-col gap-1.5 p-2`}>
      {/* Top bar */}
      <div className="flex h-4 items-center justify-between px-1 text-[10px] text-muted">
        <span className="flex items-center gap-1.5">
          <span className="relative flex size-1.5">
            <span className="absolute inset-0 animate-ping rounded-full bg-[#ea4335]/70 [animation-duration:2s]" />
            <span className="relative size-1.5 rounded-full bg-[#ea4335]" />
          </span>
          <span className="font-semibold text-fg">Live market breakdown</span>
          <span className="max-sm:hidden">· NIFTY intraday plan</span>
        </span>
        <span className="flex items-center gap-2 tabular-nums">
          <span className="flex items-center gap-1">
            <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.3">
              <circle cx="4.5" cy="4" r="2" />
              <path d="M1 10.5c0-2 1.6-3.3 3.5-3.3S8 8.5 8 10.5M8 2.2a2 2 0 010 3.6M9.5 7.6c1 .5 1.6 1.5 1.6 2.9" strokeLinecap="round" />
            </svg>
            126
          </span>
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
        </span>
      </div>

      {/* Stage: shared chart + people */}
      <div className="flex min-h-0 flex-1 gap-1.5">
        <div className="relative min-w-0 flex-1 overflow-hidden rounded-md border border-line bg-white">
          <svg viewBox="0 0 300 120" preserveAspectRatio="xMaxYMid slice" className="absolute inset-0 size-full">
            {[30, 60, 90].map((g) => (
              <line key={g} x1="0" x2="300" y1={g} y2={g} stroke="rgba(16,24,40,0.06)" />
            ))}
            <rect x="0" y={breakout - 4} width="300" height="8" fill="rgba(47,91,255,0.1)" />
            <line x1="0" x2="300" y1={breakout} y2={breakout} stroke="var(--accent)" strokeDasharray="3 3" strokeWidth="1" />
            {liveCandles.map((c, i) => (
              <InkCandle key={i} c={c} x={30 + i * 15} y={y} w={7} on />
            ))}
            {/* Roshan circles the retest */}
            <ellipse cx={233} cy={breakout - 2} rx={20} ry={13} fill="none" stroke="#f79009" strokeWidth="1.6" pathLength={1} className="v2-draw" transform={`rotate(-8 233 ${breakout})`} />
          </svg>
          <span className="absolute left-1.5 top-1.5 flex items-center gap-1 rounded bg-up/12 px-1.5 py-0.5 text-[10px] font-medium text-[#0b8a51]">
            <span className="size-1 rounded-full bg-up" />
            Viewing Roshan&apos;s screen
          </span>
          <span className="absolute right-1.5 top-1.5 rounded bg-accent px-1.5 py-0.5 text-[10px] font-medium text-white">Breakout retest</span>
          {/* Chat message */}
          <div key={message.name} className="v2-pop absolute bottom-1.5 left-1.5 flex max-w-[75%] items-center gap-1.5 rounded-lg border border-line bg-white/95 py-1 pl-1 pr-2 text-[10px] text-fg shadow-[0_6px_16px_-8px_rgba(16,24,40,0.35)] backdrop-blur">
            <Avatar name={message.name} className="size-4 text-[6px]" />
            <span className="truncate">
              <span className="font-semibold">{message.name.split(" ")[0]}:</span> <span className="text-fg/75">{message.text}</span>
            </span>
          </div>
          {/* Presenter thumbnail on small screens */}
          <div className="absolute bottom-1.5 right-1.5 grid h-12 w-16 sm:hidden">
            <Tile name="Roshan" speaking />
          </div>
        </div>

        <div className="grid w-[27%] shrink-0 grid-rows-3 gap-1.5 max-sm:hidden">
          <Tile name="Roshan" speaking />
          <Tile name="Priya K." />
          <Tile name="Rahul M." />
        </div>
      </div>

      {/* Call controls */}
      <div className="flex h-7 items-center justify-between rounded-md border border-line bg-white px-1.5">
        <div className="flex items-center">
          <CallButton label="Unmute">
            <MicOff />
          </CallButton>
          <CallButton label="Start video">
            <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round">
              <rect x="1" y="3" width="7" height="6" rx="1.2" />
              <path d="M8 5.2l3-1.7v5L8 6.8" />
            </svg>
          </CallButton>
        </div>
        <div className="flex items-center">
          <CallButton label="Participants">
            <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
              <circle cx="4.5" cy="4" r="2" />
              <path d="M1 10.5c0-2 1.6-3.3 3.5-3.3S8 8.5 8 10.5M8 2.2a2 2 0 010 3.6M9.5 7.6c1 .5 1.6 1.5 1.6 2.9" />
            </svg>
          </CallButton>
          <CallButton label="Chat" on>
            <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round">
              <path d="M2 2.5h8v5.5H5L2.5 10V8H2z" />
            </svg>
          </CallButton>
          <CallButton label="Raise hand">
            <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 6V2.5a.8.8 0 011.6 0V5.5M5.6 5V1.8a.8.8 0 011.6 0V5.5M7.2 5V2.6a.8.8 0 011.6 0V7c0 2-1.3 3.5-3.2 3.5-1.3 0-2-.6-2.7-1.6L1.8 7.2a.8.8 0 011.3-.9L4 7.3" />
            </svg>
          </CallButton>
        </div>
        <span className="rounded-md bg-[#ea4335]/10 px-2 py-1 text-[9px] font-semibold text-[#d92d20]">Leave</span>
      </div>
    </div>
  );
}

const visuals = [FoundationsVisual, PriceActionVisual, TechnicalVisual, RiskVisual, PsychologyVisual, LiveVisual];

/** The animated picture for curriculum module `index` (0 to 5) */
export default function ModuleVisual({ index }: { index: number }) {
  const Visual = visuals[index];
  return Visual ? <Visual /> : null;
}
