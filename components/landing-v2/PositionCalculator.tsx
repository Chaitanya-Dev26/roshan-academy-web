"use client";

import { useEffect, useId, useRef, useState } from "react";

const inr = (n: number, digits = 0) =>
  `₹${n.toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;

/** Glides from the last shown value to `target` instead of jumping (instant under reduced motion) */
function useTween(target: number, ms = 420) {
  const [value, setValue] = useState(target);
  const current = useRef(target);
  useEffect(() => {
    const from = current.current;
    const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : ms;
    const start = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      const p = duration ? Math.min(1, (now - start) / duration) : 1;
      const v = from + (target - from) * (1 - Math.pow(1 - p, 3));
      current.current = v;
      setValue(v);
      if (p < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return value;
}

/** 1 -> "1", 1.25 -> "1.25", 0.5 -> "0.5" */
const pct = (n: number) => n.toFixed(2).replace(/\.?0+$/, "");

/** "5,00,000" or "1850.5" -> number (NaN when empty or not a number) */
const parse = (s: string) => (s.trim() === "" ? NaN : Number(s.replace(/,/g, "")));

function Field({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="text-[13px] font-medium text-fg/75">
        {label}
      </label>
      <div className="mt-1.5 flex h-11 items-center rounded-xl border border-line-strong bg-white px-3.5 transition-colors focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15">
        <span className="text-muted">₹</span>
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ""))}
          className="h-full w-full bg-transparent pl-1.5 text-[15px] font-medium outline-none"
        />
      </div>
      {hint && <p className="mt-1 text-[12px] text-muted">{hint}</p>}
    </div>
  );
}

/** Interactive position-size calculator: how many shares to buy so one losing trade costs a fixed share of capital */
export default function PositionCalculator() {
  const [capital, setCapital] = useState("5,00,000");
  const [risk, setRisk] = useState(1);
  const [entry, setEntry] = useState("1850");
  const [stop, setStop] = useState("1822");
  const riskId = useId();

  const cap = parse(capital);
  const e = parse(entry);
  const s = parse(stop);
  const perShare = Math.abs(e - s);
  const maxLoss = (cap * risk) / 100;
  const valid = cap > 0 && e > 0 && s > 0 && perShare > 0;
  const qty = valid ? Math.floor(maxLoss / perShare) : 0;
  const side = s < e ? "Buy" : "Sell";
  const positionValue = qty * e;
  const share = cap > 0 ? (positionValue / cap) * 100 : 0;
  const target = side === "Buy" ? e + perShare * 2 : e - perShare * 2;

  const affordable = e > 0 ? Math.floor(cap / e) : 0;
  const shownQty = Math.round(useTween(qty));
  const shownLoss = useTween(qty * perShare || 0);
  const shownValue = useTween(positionValue || 0);
  const shownShare = useTween(Number.isFinite(share) ? share : 0);
  const over = share > 100;

  let problem = "";
  if (!(cap > 0)) problem = "Enter your trading capital.";
  else if (!(e > 0) || !(s > 0)) problem = "Enter an entry and a stop-loss price.";
  else if (perShare === 0) problem = "Your stop-loss can't be the same as your entry.";
  else if (qty === 0) problem = "Your stop is too far away for this risk. Widen your risk or pick a closer stop.";

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {/* Inputs */}
      <div className="rounded-[22px] border border-line bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] md:p-6">
        <div className="flex items-center gap-2.5">
          <span aria-hidden className="grid size-8 place-items-center rounded-lg bg-accent/10 text-accent">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
              <rect x="2.5" y="1.5" width="11" height="13" rx="2" />
              <path d="M5 4.5h6M5 8h1M8 8h1M11 8h0M5 11h1M8 11h1M11 11h0" strokeLinecap="round" />
            </svg>
          </span>
          <p className="v2-display text-[17px] font-semibold">Position size calculator</p>
        </div>

        <div className="mt-6 space-y-5">
          <Field label="Trading capital" value={capital} onChange={setCapital} />

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor={riskId} className="text-[13px] font-medium text-fg/75">
                Risk per trade
              </label>
              <span className="min-w-[3.5rem] rounded-full bg-accent px-2.5 py-0.5 text-center text-[12px] font-semibold text-white">{pct(risk)}%</span>
            </div>
            <input
              id={riskId}
              type="range"
              min={0.25}
              max={3}
              step={0.05}
              value={risk}
              onChange={(ev) => setRisk(Number(ev.target.value))}
              className="v2-range mt-3 w-full"
              style={{ ["--fill" as string]: `${((risk - 0.25) / 2.75) * 100}%` }}
            />
            <div aria-hidden className="relative mt-1.5 h-4 text-[11px] text-muted">
              {[0.25, 1, 2, 3].map((t) => (
                <span key={t} className="absolute -translate-x-1/2 first:translate-x-0 last:-translate-x-full" style={{ left: `${((t - 0.25) / 2.75) * 100}%` }}>
                  {t}%
                </span>
              ))}
            </div>
            <p className="mt-1 text-[12px] text-muted">Most disciplined traders risk 0.5% to 2% on one trade.</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Entry price" value={entry} onChange={setEntry} />
            <Field label="Stop-loss price" value={stop} onChange={setStop} />
          </div>
        </div>
      </div>

      {/* Result */}
      <div className="flex flex-col rounded-[22px] border border-line bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] md:p-6">
        <div className="flex items-center justify-between">
          <p className="v2-display text-[17px] font-semibold">Your position</p>
          {valid && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-[12px] font-medium text-fg/80">
              <svg aria-hidden width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={side === "Buy" ? "text-up" : "rotate-90 text-down"}>
                <path d="M3 9l6-6M4.5 3H9v4.5" />
              </svg>
              {side === "Buy" ? "Long" : "Short"}
              <span className="text-muted">·</span>
              <span className="text-muted">{side === "Buy" ? "stop below entry" : "stop above entry"}</span>
            </span>
          )}
        </div>

        <div aria-live="polite" className="mt-6 flex flex-1 flex-col">
          {problem ? (
            <p className="grid flex-1 place-items-center rounded-2xl border border-dashed border-line-strong p-6 text-center text-[14px] text-muted">{problem}</p>
          ) : (
            <>
              <div className="rounded-2xl bg-accent px-6 py-6 text-white shadow-[0_18px_40px_-18px_rgba(47,91,255,0.9),inset_0_1px_0_rgba(255,255,255,0.2)]">
                <p className="text-[13px] text-white/75">{side} this many shares</p>
                <p className="v2-display mt-1 text-[clamp(2.75rem,6vw,4rem)] font-semibold leading-none tabular-nums">
                  {shownQty.toLocaleString("en-IN")}
                </p>
                <p className="mt-3 text-[13px] text-white/80">
                  If the stop is hit, you lose <span className="font-semibold text-white">{inr(Math.round(shownLoss))}</span>, about {pct(risk)}% of your capital.
                </p>
              </div>

              <dl className="mt-3 grid grid-cols-3 gap-px overflow-hidden rounded-2xl border border-line bg-line text-[13px]">
                {[
                  ["Risk per share", inr(perShare, perShare % 1 ? 2 : 0)],
                  ["Position value", inr(Math.round(shownValue))],
                  ["Target at 1 : 2", inr(target, target % 1 ? 2 : 0)],
                ].map(([k, v]) => (
                  <div key={k} className="bg-surface-2/60 px-3.5 py-3 sm:px-4">
                    <dt className="text-[12px] text-muted sm:text-[13px]">{k}</dt>
                    <dd className="mt-0.5 font-semibold text-fg">{v}</dd>
                  </div>
                ))}
              </dl>

              {/* How much of the account this trade ties up; past the 100% line it needs leverage */}
              <div className="mt-3 rounded-2xl border border-line px-4 py-3.5">
                <div className="flex items-baseline justify-between text-[13px]">
                  <span className="text-muted">Capital used</span>
                  <span className={`font-semibold tabular-nums ${over ? "text-[#b54708]" : "text-fg"}`}>{shownShare.toFixed(1)}%</span>
                </div>
                <div className="relative mt-2.5 h-1.5 rounded-full bg-surface-2">
                  <span
                    className={`absolute inset-y-0 left-0 rounded-full transition-colors duration-300 ${over ? "bg-[#f79009]" : "bg-accent"}`}
                    style={{ width: `${Math.min(shownShare, 200) / 2}%` }}
                  />
                  <span aria-hidden className="absolute -top-1 bottom-[-4px] left-1/2 w-px bg-fg/40" />
                </div>
                <div aria-hidden className="relative mt-1.5 flex justify-between text-[11px] text-muted">
                  <span>0%</span>
                  <span className="absolute left-1/2 -translate-x-1/2">100% · your capital</span>
                  <span>200%</span>
                </div>
                <div className={`grid transition-[grid-template-rows,opacity] duration-300 ${over ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
                  <p className="overflow-hidden text-[12.5px] leading-relaxed text-fg/75">
                    <span className="mt-3 block border-t border-line pt-3">
                      <span className="font-semibold text-[#b54708]">Needs leverage.</span> Without it you can hold at most{" "}
                      <span className="font-semibold text-fg">{affordable.toLocaleString("en-IN")} shares</span>. Lower the risk or use a wider stop.
                    </span>
                  </p>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
