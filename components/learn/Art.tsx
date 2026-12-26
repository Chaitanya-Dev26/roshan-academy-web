/**
 * The drawing shown where there's no picture yet: a quiet candlestick chart, hollow candles for up and solid ones
 * for down, so it needs no colour. The same seed always draws the same chart.
 */

/** Small repeatable random from a string */
function seeded(text: string) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const COUNT = 12;

function makeCandles(seed: string) {
  const rand = seeded(seed);
  let price = 45;
  return Array.from({ length: COUNT }, (_, i) => {
    const open = price;
    price = Math.max(18, Math.min(104, price + (rand() - 0.38) * 30));
    // Tiny bodies look like mistakes at this size
    if (Math.abs(price - open) < 5) price = open + (price >= open ? 5 : -5);
    return { x: 168 + i * 19, open, close: price, hi: Math.max(open, price) + 4 + rand() * 9, lo: Math.min(open, price) - 4 - rand() * 9 };
  });
}

const y = (v: number) => 192 - v * 1.45;

function Drawing({ seed, number, dark }: { seed: string; number: string | null; dark: boolean }) {
  const ink = dark ? "#ffffff" : "#0a0a0a";
  const paper = dark ? "#161616" : "#f0f0f0";
  return (
    <span className="absolute inset-0 block" style={{ background: paper }} aria-hidden>
      <svg viewBox="0 0 400 225" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
        {[45, 90, 135, 180].map((v) => (
          <line key={v} x1="0" x2="400" y1={v} y2={v} stroke={ink} strokeOpacity="0.07" />
        ))}
        {makeCandles(seed).map((c, i) => (
          <g key={i} stroke={ink} strokeWidth="1.6" opacity={0.25 + (i / COUNT) * 0.75}>
            <line x1={c.x} x2={c.x} y1={y(c.hi)} y2={y(c.lo)} />
            <rect x={c.x - 5.5} y={y(Math.max(c.open, c.close))} width="11" height={Math.abs(c.close - c.open) * 1.45} rx="1.4" fill={c.close >= c.open ? paper : ink} />
          </g>
        ))}
      </svg>
      {number && <span className="v2-display absolute left-[7%] top-[10%] text-[clamp(2.25rem,4.5vw,3.5rem)] font-semibold leading-none" style={{ color: ink }}>{number}</span>}
    </span>
  );
}

/** Fills its parent (which needs `relative`) with the picture, or with the drawing when there isn't one */
export function Picture({ src, seed, number = null, dark = false, className = "" }: { src: string | null; seed: string; number?: string | null; dark?: boolean; className?: string }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element -- video thumbnail from the CDN or a cover from our own database, purely decorative
    <img src={src} alt="" className={`mono-img absolute inset-0 size-full object-cover ${className}`} />
  ) : (
    <Drawing seed={seed} number={number} dark={dark} />
  );
}

/** A module's drawing: "01", "02", … */
export const ModuleArt = ({ number, seed }: { number: number; seed: string }) => <Drawing seed={seed} number={String(number).padStart(2, "0")} dark={false} />;
