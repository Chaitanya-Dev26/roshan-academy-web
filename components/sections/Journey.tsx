"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { journey } from "@/lib/content";

gsap.registerPlugin(ScrollTrigger);

// ---- Chart geometry (SVG user units) ----
const N = 26;
const W = 1000;
const H = 520;
const PAD_X = 30;
const PAD_Y = 36;
const STEP = (W - PAD_X * 2) / N;
const BODY_W = STEP * 0.46;
const BREAKOUT_FROM = N - 6;

type Candle = { o: number; c: number; h: number; l: number };

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);
const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const yOf = (v: number) => PAD_Y + ((100 - v) / 100) * (H - PAD_Y * 2);
const xOf = (i: number) => PAD_X + STEP * (i + 0.5);

/** Three chart states the scroll morphs between: random noise → rising structure → breakout. */
function buildStates() {
  const rand = mulberry32(11);
  const noise: Candle[] = [];
  const structure: Candle[] = [];
  for (let i = 0; i < N; i++) {
    const a = 14 + rand() * 70;
    const b = 14 + rand() * 70;
    noise.push({ o: a, c: b, h: Math.max(a, b) + 2 + rand() * 9, l: Math.min(a, b) - 2 - rand() * 9 });

    const base = 24 + i * 1.35 + Math.sin(i * 0.9) * 5.5;
    const up = Math.cos(i * 0.9) > -0.25;
    const body = 2.6 + rand() * 2.6;
    const o = up ? base - body / 2 : base + body / 2;
    const c = up ? base + body / 2 : base - body / 2;
    structure.push({ o, c, h: Math.max(o, c) + 1.4 + rand() * 2.2, l: Math.min(o, c) - 1.4 - rand() * 2.2 });
  }
  const start = structure[BREAKOUT_FROM - 1].c;
  const edge: Candle[] = structure.map((s, i) => {
    const k = i - BREAKOUT_FROM;
    if (k < 0) return { ...s };
    const o = start + 3 + k * 7;
    const c = o + 5.6 + k * 0.4;
    return { o, c, h: Math.min(98.5, c + 1.8), l: o - 1.6 };
  });
  // Resistance = top of the range before the breakout
  const resistance = Math.max(...structure.map((s) => s.h)) + 1;
  return { noise, structure, edge, resistance };
}

// Deterministic, so it can be computed once at module load
const STATES = buildStates();

// Trendline under the rising lows
const TREND_A = { x: xOf(0), y: yOf(24 - 10.5) };
const TREND_B = { x: xOf(N - 1), y: yOf(24 + (N - 1) * 1.35 - 10.5) };
const TREND_LEN = Math.hypot(TREND_B.x - TREND_A.x, TREND_B.y - TREND_A.y);

export default function Journey() {
  const root = useRef<HTMLElement>(null);
  const bodies = useRef<(SVGRectElement | null)[]>([]);
  const wicks = useRef<(SVGLineElement | null)[]>([]);
  const trend = useRef<SVGLineElement>(null);
  const resist = useRef<SVGGElement>(null);
  const breakout = useRef<SVGGElement>(null);
  const price = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  useLayoutEffect(() => {
    const { noise, structure, edge, resistance } = STATES;
    const resistY = yOf(resistance);
    let lastStep = -1;

    const render = (p: number) => {
      const t1 = smooth(seg(p, 0.1, 0.4)); // noise → structure
      const t2 = smooth(seg(p, 0.62, 0.86)); // structure → breakout
      for (let i = 0; i < N; i++) {
        const a = noise[i];
        const b = structure[i];
        const c = edge[i];
        const o = lerp(lerp(a.o, b.o, t1), c.o, t2);
        const cl = lerp(lerp(a.c, b.c, t1), c.c, t2);
        const h = lerp(lerp(a.h, b.h, t1), c.h, t2);
        const l = lerp(lerp(a.l, b.l, t1), c.l, t2);
        const top = yOf(Math.max(o, cl));
        const bot = yOf(Math.min(o, cl));
        const body = bodies.current[i];
        const wick = wicks.current[i];
        if (body) {
          body.setAttribute("y", top.toFixed(2));
          body.setAttribute("height", Math.max(1.5, bot - top).toFixed(2));
          const up = cl >= o;
          const blue = i >= BREAKOUT_FROM ? t2 : 0;
          if (blue > 0.02) {
            body.setAttribute("fill", `rgba(47,91,255,${(0.25 + 0.75 * blue).toFixed(3)})`);
            body.setAttribute("stroke", `rgba(120,150,255,${blue.toFixed(3)})`);
          } else {
            body.setAttribute("fill", up ? "rgba(7,8,11,1)" : "rgba(107,111,118,0.55)");
            body.setAttribute("stroke", up ? "rgba(244,244,245,0.75)" : "rgba(107,111,118,0.9)");
          }
        }
        if (wick) {
          wick.setAttribute("y1", yOf(h).toFixed(2));
          wick.setAttribute("y2", yOf(l).toFixed(2));
        }
      }

      // Trendline draws in during "structure"
      const draw = seg(p, 0.38, 0.6);
      if (trend.current) {
        trend.current.setAttribute("stroke-dashoffset", (TREND_LEN * (1 - draw)).toFixed(1));
        trend.current.style.opacity = draw > 0.001 ? "1" : "0";
      }
      if (resist.current) {
        resist.current.style.opacity = String(seg(p, 0.42, 0.56) * (1 - 0.5 * t2));
        resist.current.setAttribute("transform", `translate(0 ${resistY.toFixed(2)})`);
      }
      if (breakout.current) breakout.current.style.opacity = String(seg(p, 0.82, 0.95));

      // Illustrative price read-out follows the last candle
      if (price.current) {
        const last = lerp(lerp(noise[N - 1].c, structure[N - 1].c, t1), edge[N - 1].c, t2);
        price.current.textContent = (21800 + last * 42).toLocaleString("en-IN", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });
      }
      if (bar.current) bar.current.style.transform = `scaleX(${p})`;

      const step = p < 0.3 ? 0 : p < 0.7 ? 1 : 2;
      if (step !== lastStep) {
        lastStep = step;
        setActive(step);
      }
    };

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      render(1);
      return;
    }

    render(0);
    const st = ScrollTrigger.create({
      trigger: root.current,
      start: "top top",
      end: () => `+=${Math.round(window.innerHeight * 2.4)}`,
      pin: true,
      scrub: true,
      invalidateOnRefresh: true,
      onUpdate: (self) => render(self.progress),
    });
    return () => st.kill();
  }, []);

  const { noise } = STATES;

  return (
    <section ref={root} id="method" className="relative h-svh min-h-[640px] overflow-hidden border-y border-line bg-bg">
      <div className="mx-auto grid h-full max-w-[1600px] grid-rows-[auto_auto] content-center gap-8 px-5 py-20 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:grid-rows-1 md:items-center md:gap-16 md:px-10">
        {/* Steps */}
        <div className="order-2 md:order-1">
          <h2 className="mb-6 font-mono text-[11px] font-normal uppercase tracking-[0.25em] text-muted md:mb-10">
            ( {journey.label} )
          </h2>
          <ol>
            {journey.steps.map((s, i) => (
              <li
                key={s.n}
                className={`border-line transition-opacity duration-500 md:border-t md:py-6 md:first:border-t-0 md:first:pt-0 motion-reduce:opacity-100 ${
                  active === i ? "opacity-100" : "opacity-20 max-md:hidden motion-reduce:max-md:block"
                }`}
              >
                <div className="flex gap-5">
                  <span className="pt-2 font-mono text-xs text-accent-soft">{s.n}</span>
                  <div>
                    <h3 className="text-[clamp(1.9rem,3.6vw,3.4rem)] font-semibold leading-[1] tracking-[-0.035em]">
                      {s.heading.pre}{" "}
                      <span className="font-serif font-normal italic tracking-[-0.01em]">{s.heading.accent}</span>
                    </h3>
                    <p
                      className={`max-w-md overflow-hidden text-[15px] leading-relaxed text-fg/60 transition-all duration-500 motion-reduce:mt-3 motion-reduce:max-h-40 ${
                        active === i ? "mt-3 max-h-40" : "max-h-0"
                      }`}
                    >
                      {s.body}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>

        {/* Chart panel */}
        <div data-glow className="order-1 rounded-2xl border border-line bg-white/[0.015] p-4 md:order-2 md:p-6">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.2em] text-muted md:text-[11px]">
            <span>{journey.chartLabel}</span>
            <span className="text-fg/80">
              ₹<span ref={price}>24,318.45</span>
            </span>
          </div>

          <svg viewBox={`0 0 ${W} ${H}`} className="mt-4 h-auto w-full" role="img" aria-label="Illustrative candlestick chart">
            {/* Faint horizontal grid */}
            {[0, 1, 2, 3, 4].map((k) => (
              <line
                key={k}
                x1={0}
                x2={W}
                y1={PAD_Y + (k * (H - PAD_Y * 2)) / 4}
                y2={PAD_Y + (k * (H - PAD_Y * 2)) / 4}
                stroke="rgba(255,255,255,0.05)"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
              />
            ))}

            {/* Resistance */}
            <g ref={resist} style={{ opacity: 0 }}>
              <line x1={0} x2={W} y1={0} y2={0} stroke="rgba(244,244,245,0.35)" strokeDasharray="6 8" strokeWidth={1} vectorEffect="non-scaling-stroke" />
              <text x={8} y={-8} fill="rgba(244,244,245,0.5)" fontSize={15} fontFamily="var(--font-jetbrains)" letterSpacing="0.1em">
                RESISTANCE
              </text>
            </g>

            {/* Trendline */}
            <line
              ref={trend}
              x1={TREND_A.x}
              y1={TREND_A.y}
              x2={TREND_B.x}
              y2={TREND_B.y}
              stroke="#5b7fff"
              strokeWidth={2}
              strokeDasharray={TREND_LEN}
              strokeDashoffset={TREND_LEN}
              strokeLinecap="round"
              style={{ opacity: 0 }}
            />

            {/* Candles */}
            {noise.map((c, i) => {
              const top = yOf(Math.max(c.o, c.c));
              const bot = yOf(Math.min(c.o, c.c));
              return (
                <g key={i}>
                  <line
                    ref={(el) => {
                      wicks.current[i] = el;
                    }}
                    x1={xOf(i)}
                    x2={xOf(i)}
                    y1={yOf(c.h)}
                    y2={yOf(c.l)}
                    stroke="rgba(244,244,245,0.35)"
                    strokeWidth={1.5}
                  />
                  <rect
                    ref={(el) => {
                      bodies.current[i] = el;
                    }}
                    x={xOf(i) - BODY_W / 2}
                    y={top}
                    width={BODY_W}
                    height={Math.max(1.5, bot - top)}
                    rx={2}
                    fill="rgba(7,8,11,1)"
                    stroke="rgba(244,244,245,0.75)"
                    strokeWidth={1.5}
                  />
                </g>
              );
            })}

            {/* Breakout label */}
            <g ref={breakout} style={{ opacity: 0 }}>
              <text
                x={xOf(N - 1) + BODY_W / 2}
                y={PAD_Y - 10}
                textAnchor="end"
                fill="#7d97ff"
                fontSize={15}
                fontFamily="var(--font-jetbrains)"
                letterSpacing="0.1em"
              >
                BREAKOUT ↗
              </text>
            </g>
          </svg>

          <div className="mt-4 h-px w-full bg-line">
            <div ref={bar} className="h-px w-full origin-left scale-x-0 bg-accent" />
          </div>
        </div>
      </div>
    </section>
  );
}
