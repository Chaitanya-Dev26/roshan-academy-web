/** Visual pieces for the student dashboard (server components) */

export const card = "rounded-2xl border border-line bg-white";

/** Delay for a card's fade-in (`dash-in`); `i` is its order on the page */
export const appear = (i: number) => ({ style: { "--d": `${i * 60}ms` } as React.CSSProperties });

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <h2 className="v2-display text-[19px] font-semibold leading-tight">{children}</h2>
      {action}
    </div>
  );
}

/* ------------------------------------------------------------------ icons */

const stroke = { fill: "none", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round" } as const;

export function PlayIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden>
      <path d="M6.5 4.6v10.8a.8.8 0 0 0 1.2.7l8.6-5.4a.8.8 0 0 0 0-1.4L7.7 3.9a.8.8 0 0 0-1.2.7Z" fill="currentColor" />
    </svg>
  );
}

export function ArrowRight({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" {...stroke} strokeWidth="1.6" className={className} aria-hidden>
      <path d="M3 8h10M9 4l4 4-4 4" />
    </svg>
  );
}

export function Check({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" {...stroke} strokeWidth="2" className={className} aria-hidden>
      <path d="m3.5 8.5 3 3 6-7" />
    </svg>
  );
}

export function Lock({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" {...stroke} strokeWidth="1.5" className={className} aria-hidden>
      <rect x="3" y="7" width="10" height="7" rx="1.8" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
    </svg>
  );
}

export function Clock({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" {...stroke} strokeWidth="1.5" className={className} aria-hidden>
      <circle cx="8" cy="8" r="6" />
      <path d="M8 4.8V8l2.2 1.4" />
    </svg>
  );
}

/* ------------------------------------------------------------------ lesson artwork */

/** Small deterministic random from a string, so a lesson always gets the same chart */
function seeded(text: string) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** Candles for the stand-in artwork, the same every time for a given seed */
function makeCandles(seed: string, count: number) {
  const rand = seeded(seed);
  const out: { x: number; open: number; close: number; hi: number; lo: number }[] = [];
  let price = 60;
  for (let i = 0; i < count; i++) {
    const open = price;
    price = Math.max(20, Math.min(100, price + (rand() - 0.4) * 22));
    out.push({ x: 160 + i * 17, open, close: price, hi: Math.max(open, price) + 4 + rand() * 8, lo: Math.min(open, price) - 4 - rand() * 8 });
  }
  return out;
}

/** Stand-in when a lesson has no video thumbnail yet: navy, a quiet chart and the lesson number */
export function LessonArt({ number, seed }: { number: string | null; seed: string }) {
  const count = 14;
  const candles = makeCandles(seed, count);
  const y = (v: number) => 190 - v * 1.5;
  return (
    <div className="absolute inset-0 bg-[#0b1230]">
      <svg viewBox="0 0 400 225" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" aria-hidden>
        {[45, 90, 135, 180].map((v) => (
          <line key={v} x1="0" x2="400" y1={v} y2={v} stroke="white" strokeOpacity="0.06" />
        ))}
        {candles.map((c, i) => {
          const up = c.close >= c.open;
          const top = y(Math.max(c.open, c.close));
          const h = Math.max(2, Math.abs(c.close - c.open));
          const color = up ? "#7c9bff" : "#ffffff";
          const op = 0.3 + (i / count) * 0.6;
          return (
            <g key={i} opacity={op}>
              <line x1={c.x} x2={c.x} y1={y(c.hi)} y2={y(c.lo)} stroke={color} strokeWidth="1.6" />
              <rect x={c.x - 6} y={top} width="12" height={h * 1.5} rx="1.6" fill={color} />
            </g>
          );
        })}
      </svg>
      {number && (
        <span className="v2-display absolute left-6 top-5 text-[clamp(2.5rem,6vw,4rem)] font-semibold leading-none text-white/90">{number}</span>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ progress */

/** Thin ring for a module in progress, with its number inside */
export function Ring({ value, children }: { value: number; children: React.ReactNode }) {
  const r = 16;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative grid size-9 shrink-0 place-items-center text-[13px] font-semibold text-accent">
      <svg viewBox="0 0 36 36" className="absolute inset-0 size-full -rotate-90" aria-hidden>
        <circle cx="18" cy="18" r={r} fill="none" stroke="currentColor" strokeOpacity="0.14" strokeWidth="2.5" />
        {value > 0 && <circle cx="18" cy="18" r={r} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={`${value * c} ${c}`} />}
      </svg>
      {children}
    </span>
  );
}

/** Lessons finished per week; the last bar is this week */
export function WeeklyChart({ weeks }: { weeks: { label: string; count: number; current: boolean }[] }) {
  const top = Math.max(4, ...weeks.map((w) => w.count));
  return (
    <div className="grid grid-cols-6 items-end gap-2.5">
      {weeks.map((w, i) => (
        <div key={i} className="flex flex-col items-center gap-2">
          <div className="relative flex h-28 w-full items-end">
            <div
              className={`dash-rise relative w-full rounded-[8px] ${w.current ? "bg-accent" : w.count ? "bg-accent/25" : "bg-surface-2"}`}
              style={{ height: w.count ? `${Math.max(14, (w.count / top) * 100)}%` : "8px" }}
            >
              {w.count > 0 && (
                <span className={`absolute inset-x-0 -top-5 text-center text-[11px] font-semibold ${w.current ? "text-accent" : "text-fg/55"}`}>{w.count}</span>
              )}
            </div>
          </div>
          <span className={`whitespace-nowrap text-[11px] ${w.current ? "font-semibold text-fg" : "text-muted"}`}>{w.label}</span>
        </div>
      ))}
    </div>
  );
}

/** The student's avatar inside a ring showing how much of the course is done */
export function ProgressAvatar({ value, children }: { value: number; children: React.ReactNode }) {
  const r = 46;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative size-[104px]">
      <svg viewBox="0 0 104 104" className="absolute inset-0 size-full -rotate-90" aria-hidden>
        <circle cx="52" cy="52" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="5" />
        {value > 0 && (
          <circle cx="52" cy="52" r={r} fill="none" stroke="var(--accent)" strokeWidth="5" strokeLinecap="round" strokeDasharray={`${Math.max(0.02, value) * c} ${c}`} />
        )}
      </svg>
      <div className="absolute inset-[11px] overflow-hidden rounded-full">{children}</div>
      <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-fg px-2 py-0.5 text-[11px] font-semibold text-white ring-[3px] ring-white">
        {Math.round(value * 100)}%
      </span>
    </div>
  );
}
