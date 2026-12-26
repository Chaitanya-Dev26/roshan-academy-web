"use client";

import { useState } from "react";

export type WeekPoint = { label: string; /** e.g. "14 – 20 Dec" */ range: string; value: number; /** This week, still filling up */ current: boolean };
export type WeekSeries = { id: string; label: string; /** After the number, e.g. "sign-ups" */ unit: string; format?: "inr"; points: WeekPoint[]; empty: string };

const inr = (paise: number) => `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;
const compact = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });

/** A clean top value for the axis: 1, 2, 4 or 5 times a power of ten, divisible by 4 steps where possible */
function niceTop(max: number) {
  if (max <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(max));
  for (const m of [1, 2, 4, 5, 8, 10]) if (m * pow >= max) return m * pow;
  return 10 * pow;
}

/**
 * Bars per week, with a switch when there's more than one measure. One measure at a time, so there is never a
 * second axis. This week is lighter because it isn't finished. Hover, tap or arrow through for exact numbers.
 */
export default function WeekBars({ series, height = 176 }: { series: WeekSeries[]; height?: number }) {
  const [id, setId] = useState(series[0]!.id);
  const [active, setActive] = useState<number | null>(null);
  const s = series.find((x) => x.id === id) ?? series[0]!;
  const show = (v: number) => (s.format === "inr" ? inr(v) : v.toLocaleString("en-IN"));
  const tick = (v: number) => (s.format === "inr" ? `₹${compact.format(v / 100)}` : v.toLocaleString("en-IN"));

  const scale = s.format === "inr" ? 100 : 1;
  const top = niceTop(Math.max(...s.points.map((p) => p.value)) / scale) * scale;
  const ticks = [top, top / 2, 0];
  const empty = s.points.every((p) => p.value === 0);
  const shown = active !== null ? s.points[active] : undefined;

  return (
    <div>
      {series.length > 1 && (
        <div role="group" aria-label="What to show" className="mb-5 inline-flex rounded-lg bg-surface-2 p-1">
          {series.map((x) => (
            <button
              key={x.id}
              type="button"
              aria-pressed={x.id === s.id}
              onClick={() => setId(x.id)}
              className={`h-8 rounded-md px-3 text-[13px] font-medium transition-colors ${x.id === s.id ? "bg-surface text-fg shadow-[0_1px_2px_rgb(0_0_0/0.12)]" : "text-muted hover:text-fg"}`}
            >
              {x.label}
            </button>
          ))}
        </div>
      )}

      <div className="flex gap-3" onMouseLeave={() => setActive(null)}>
        <div className="flex shrink-0 flex-col justify-between text-right text-[12px] leading-none text-muted" style={{ height }} aria-hidden>
          {ticks.map((t) => (
            <span key={t}>{tick(t)}</span>
          ))}
        </div>
        <div className="relative min-w-0 flex-1">
          <div className="absolute inset-x-0 flex flex-col justify-between" style={{ height }} aria-hidden>
            {ticks.map((t, i) => (
              <span key={t} className={`h-px ${i === ticks.length - 1 ? "bg-line-strong" : "bg-line"}`} />
            ))}
          </div>
          <div className="relative grid" style={{ gridTemplateColumns: `repeat(${s.points.length}, minmax(0, 1fr))` }} role="group" aria-label={`${s.label} per week`}>
            {s.points.map((p, i) => (
              <button
                key={p.range}
                type="button"
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                onClick={() => setActive(i)}
                aria-label={`${p.range}${p.current ? ", this week so far" : ""}: ${show(p.value)} ${s.unit}`}
                className="group flex cursor-default flex-col items-center"
              >
                <span className={`flex w-full items-end justify-center rounded-t-md transition-colors ${active === i ? "bg-fg/[0.05]" : ""}`} style={{ height }}>
                  <span
                    className={`dash-rise block w-[62%] max-w-6 rounded-t-[4px] ${p.current ? "bg-[#9a9a9a]" : "bg-fg"}`}
                    // A week with a little activity still gets a visible sliver
                    style={{ height: p.value ? `max(3px, ${(p.value / top) * 100}%)` : 0 }}
                  />
                </span>
                <span className={`mt-2 whitespace-nowrap text-[12px] leading-4 ${p.current ? "font-medium text-fg" : `text-muted ${i % 2 !== (s.points.length - 1) % 2 ? "max-xl:invisible" : ""}`}`}>{p.current ? "Now" : p.label}</span>
              </button>
            ))}
          </div>

          {shown && (
            <div
              className="on-dark pointer-events-none absolute top-0 z-10 -translate-x-1/2 -translate-y-2 whitespace-nowrap rounded-lg bg-fg px-3 py-2 text-white"
              style={{ left: `clamp(76px, ${((active! + 0.5) / s.points.length) * 100}%, calc(100% - 76px))` }}
              aria-hidden
            >
              <p className="text-[14px] font-semibold leading-tight">
                {show(shown.value)} {s.format === "inr" ? "" : s.unit}
              </p>
              <p className="mt-0.5 text-[12px] text-white/70">
                {shown.range}
                {shown.current ? ", so far" : ""}
              </p>
            </div>
          )}
          {empty && !shown && <p className="absolute inset-x-0 top-[38%] text-center text-[14px] text-muted">{s.empty}</p>}
        </div>
      </div>
    </div>
  );
}
