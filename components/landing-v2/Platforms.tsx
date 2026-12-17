import Image from "next/image";
import { container } from "./ui";

// Platforms and markets the course works with. PLACEHOLDER: Roshan to confirm which ones he teaches.
const items: { name: string; src: string; kind: "wordmark" | "icon"; w: number; h: number; size?: string }[] = [
  { name: "NSE", src: "/logos/nse.svg", kind: "wordmark", w: 250, h: 85, size: "h-6 md:h-7" },
  { name: "BSE Sensex", src: "/logos/sensex.svg", kind: "wordmark", w: 700, h: 250 },
  { name: "NIFTY 50", src: "/logos/nifty50.svg", kind: "wordmark", w: 376, h: 148 },
  { name: "TradingView", src: "/logos/tradingview.svg", kind: "icon", w: 24, h: 24 },
  { name: "Zerodha", src: "/logos/zerodha.svg", kind: "icon", w: 24, h: 24 },
];

/** Quiet trust strip under the hero: the markets and tools the lessons use */
export default function Platforms() {
  return (
    <section aria-labelledby="platforms-title" className={`${container} pb-6 pt-16 md:pb-8 md:pt-20`}>
      <p id="platforms-title" className="text-center text-[15px] text-muted">
        Learn on the markets and tools Indian traders <span className="text-fg">actually use</span>
      </p>

      <ul className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-5">
        {items.map((it, i) => (
          <li
            key={it.name}
            className={`group grid h-24 place-items-center bg-surface transition-colors hover:bg-white md:h-28 ${
              i === items.length - 1 ? "max-sm:col-span-2" : ""
            }`}
          >
            <span className="flex items-center gap-2.5 opacity-55 grayscale transition-[opacity,filter] duration-300 group-hover:opacity-100 group-hover:grayscale-0">
              <Image
                src={it.src}
                alt={it.kind === "wordmark" ? it.name : ""}
                width={it.w}
                height={it.h}
                className={it.kind === "wordmark" ? `w-auto ${it.size ?? "h-7 md:h-9"}` : "size-6"}
              />
              {it.kind === "icon" && <span className="v2-display text-[17px] font-semibold text-fg">{it.name}</span>}
            </span>
          </li>
        ))}
      </ul>

      <p className="mt-4 text-center text-xs text-muted/80">
        Names and logos belong to their owners. We are not affiliated with or endorsed by them.
      </p>
    </section>
  );
}
