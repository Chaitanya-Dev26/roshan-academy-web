import Link from "next/link";
import { finalCta, footer } from "@/lib/content";
import Reveal from "./Reveal";
import { btnPrimary, btnSecondary, container } from "./ui";

// What a student sees after joining: the first lesson of Module 1 (titles and times are illustrative)
const upNext = [
  { n: "1.1", title: "How the market really works", time: "8:12", state: "playing" },
  { n: "1.2", title: "Order types: market, limit, stop", time: "11:40", state: "next" },
  { n: "1.3", title: "Choosing your timeframe", time: "9:05", state: "next" },
  { n: "1.4", title: "Reading your first chart", time: "14:20", state: "next" },
];

// Candles for the video frame: [open, close, high, low] on a 0-100 scale
const candles: [number, number, number, number][] = [
  [40, 46, 49, 37], [46, 43, 48, 40], [43, 50, 53, 42], [50, 48, 54, 45], [48, 56, 58, 47],
  [56, 53, 59, 51], [53, 60, 63, 52], [60, 58, 62, 55], [58, 66, 69, 57], [66, 63, 68, 61],
  [63, 70, 73, 62], [70, 68, 72, 65], [68, 75, 78, 67], [75, 73, 77, 70], [73, 80, 83, 72],
];

function LessonPreview() {
  // Map prices 30-90 onto the frame, leaving room for the label on top and the player bar below
  const y = (v: number) => 112 - ((v - 34) / 52) * 84;
  return (
    <div className="absolute inset-x-6 top-12 overflow-hidden rounded-t-[20px] border border-line bg-white shadow-[0_30px_60px_-30px_rgba(16,24,40,0.45)] lg:inset-x-10">
      <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
        <div>
          <p className="text-[11px] font-medium text-muted">Module 1 · Market Foundations</p>
          <p className="mt-0.5 text-[14px] font-semibold">How the market really works</p>
        </div>
        <span className="rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-medium text-muted">1 of 14</span>
      </div>

      <div className="relative aspect-[16/7] bg-[#0b1230]">
        <svg viewBox="0 0 480 140" preserveAspectRatio="none" className="absolute inset-0 size-full">
          {[30, 60, 90, 120].map((g) => (
            <line key={g} x1="0" x2="480" y1={g} y2={g} stroke="rgba(255,255,255,0.06)" />
          ))}
          <line x1="0" x2="480" y1={y(62)} y2={y(62)} stroke="rgba(47,91,255,0.7)" strokeDasharray="4 4" />
          {candles.map(([o, c, h, l], i) => {
            const x = 40 + i * 27;
            const up = c >= o;
            const col = up ? "#12b76a" : "#f04438";
            return (
              <g key={i}>
                <line x1={x} x2={x} y1={y(h)} y2={y(l)} stroke={col} strokeWidth="1.5" />
                <rect x={x - 6} y={y(Math.max(o, c))} width="12" height={Math.max(2, Math.abs(y(o) - y(c)))} rx="1.5" fill={col} />
              </g>
            );
          })}
        </svg>
        <span className="absolute left-4 top-3 rounded-md bg-white/10 px-2 py-1 text-[10px] font-medium text-white/80 backdrop-blur">NIFTY 50 · 15m</span>
        <span className="absolute grid size-12 place-items-center rounded-full bg-white/95 text-accent shadow-lg [left:calc(50%-24px)] [top:calc(50%-24px)]">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
            <path d="M5 3.2v9.6a.6.6 0 00.9.5l7.4-4.8a.6.6 0 000-1L5.9 2.7a.6.6 0 00-.9.5z" />
          </svg>
        </span>
        <div className="absolute inset-x-0 bottom-0 flex items-center gap-3 bg-gradient-to-t from-black/50 to-transparent px-4 pb-3 pt-6 text-[10px] text-white/80">
          <span>2:41</span>
          <span className="relative h-1 flex-1 rounded-full bg-white/20">
            <span className="absolute inset-y-0 left-0 w-[33%] rounded-full bg-accent" />
            <span className="absolute top-1/2 size-2.5 -translate-y-1/2 rounded-full bg-white [left:calc(33%-5px)]" />
          </span>
          <span>8:12</span>
        </div>
      </div>

      <div className="px-5 py-4">
        <p className="text-[11px] font-semibold text-muted">Up next</p>
        <ul className="mt-2.5 space-y-1">
          {upNext.map((l) => (
            <li key={l.n} className={`flex items-center gap-3 rounded-xl px-2.5 py-2 text-[13px] ${l.state === "playing" ? "bg-accent/[0.07]" : ""}`}>
              <span className={`w-7 text-[11px] font-medium ${l.state === "playing" ? "text-accent" : "text-muted"}`}>{l.n}</span>
              <span className={`flex-1 truncate ${l.state === "playing" ? "font-semibold text-accent" : "text-fg/80"}`}>{l.title}</span>
              <span className="text-[11px] text-muted">{l.time}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

const columns = [
  {
    title: "Learn",
    links: [
      { label: "Curriculum", href: "#curriculum" },
      { label: "Calculator", href: "#calculator" },
      { label: "Pricing", href: "#pricing" },
      { label: "FAQ", href: "#faq" },
    ],
  },
  {
    title: "Academy",
    links: [
      { label: "Mentor", href: "#mentor" },
      { label: "Student stories", href: "#reviews" },
      { label: "Contact", href: "/contact" },
      { label: "Log in", href: "/login" },
    ],
  },
  footer.columns[2], // Social (PLACEHOLDER links)
];

/** Section 10: last call to action, sitting on top of the blue footer */
export default function FinalCta() {
  return (
    <div className="relative">
      <Reveal className={`${container} relative z-10`}>
        <div className="rv grid overflow-hidden rounded-[30px] border border-line bg-[linear-gradient(135deg,#ffffff_0%,#f3f6ff_60%,#e6ecff_100%)] shadow-[0_40px_80px_-40px_rgba(16,24,40,0.45)] md:grid-cols-[1.15fr_0.85fr]">
          <div className="p-8 md:p-12">
            <p className="text-[13px] font-medium text-accent">{finalCta.label}</p>
            <h2 className="v2-display mt-3 text-[clamp(2.25rem,4.6vw,3.75rem)] font-medium leading-[1.04]">
              {finalCta.heading.strong} <span className="text-accent">{finalCta.heading.soft}</span>
            </h2>
            <p className="mt-4 max-w-md text-[17px] leading-relaxed text-muted">{finalCta.body}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#pricing" className={btnPrimary}>
                {finalCta.cta.label}
              </a>
              <a href="#curriculum" className={btnSecondary}>
                See the curriculum
              </a>
            </div>
          </div>

          <div aria-hidden className="relative min-h-[360px] max-md:hidden">
            <LessonPreview />
          </div>
        </div>
      </Reveal>

      <footer className="-mt-32 px-2 pb-2 md:-mt-40 md:px-3 md:pb-3">
        <div className="relative overflow-hidden rounded-[24px] bg-accent pt-44 text-white md:rounded-[32px] md:pt-56">
          <div
            aria-hidden
            className="absolute inset-0 opacity-40 [background-image:linear-gradient(to_right,rgba(255,255,255,0.08)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.08)_1px,transparent_1px)] [background-size:56px_56px] [mask-image:linear-gradient(to_bottom,#000,transparent_80%)]"
          />

          <p
            aria-hidden
            className="v2-display relative select-none text-center text-[19vw] font-semibold leading-[0.8] tracking-[-0.06em] [font-stretch:100%] text-transparent [-webkit-background-clip:text] [background-clip:text] [background-image:linear-gradient(to_bottom,rgba(255,255,255,0.28),rgba(255,255,255,0.04))] xl:text-[16.5rem]"
          >
            ROSHAN
          </p>

          <div className={`${container} relative mt-12 md:mt-16`}>
            <div className="grid grid-cols-2 gap-x-6 gap-y-10 border-t border-white/15 pt-10 md:grid-cols-[1.4fr_repeat(3,1fr)]">
              <div className="col-span-2 md:col-span-1">
                <div className="flex items-center gap-2">
                  <svg aria-hidden width="26" height="26" viewBox="0 0 26 26" className="text-white">
                    <rect x="3" y="9" width="4" height="10" rx="1" fill="currentColor" opacity="0.5" />
                    <rect x="11" y="5" width="4" height="14" rx="1" fill="currentColor" opacity="0.75" />
                    <rect x="19" y="2" width="4" height="13" rx="1" fill="currentColor" />
                  </svg>
                  <span className="v2-display text-[19px] font-semibold">Roshan</span>
                </div>
                <p className="mt-3 max-w-xs text-[14px] leading-relaxed text-white/70">Price action, risk and discipline, taught step by step.</p>
              </div>
              {columns.map((col) => (
                <div key={col.title}>
                  <p className="text-[13px] font-semibold text-white/60">{col.title}</p>
                  <ul className="mt-4 space-y-2.5">
                    {col.links.map((l) => (
                      <li key={l.label}>
                        <Link href={l.href} className="text-[15px] text-white/90 transition-colors hover:text-white hover:underline hover:underline-offset-4">
                          {l.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <p className="mt-12 text-[12px] leading-relaxed text-white/55">{footer.disclaimer}</p>

            <div className="mt-6 flex flex-col gap-3 border-t border-white/15 py-6 text-[13px] text-white/70 sm:flex-row sm:items-center sm:justify-between">
              <p>© {footer.year} Roshan Trading Academy. All rights reserved.</p>
              <ul className="flex flex-wrap gap-x-5 gap-y-1">
                {footer.legal.map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} className="transition-colors hover:text-white">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
