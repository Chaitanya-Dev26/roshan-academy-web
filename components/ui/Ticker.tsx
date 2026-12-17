"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { tickers, type TickerLogo as Logo } from "@/lib/content";

type Quote = (typeof tickers)[number] & { price: number; openChange: number };

function fmt(n: number) {
  return n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Instrument logo: wordmarks on a white badge, icons on a dark badge, currency pairs as two overlapping flags. */
function TickerLogo({ logo }: { logo: Logo }) {
  if (logo.src.length > 1) {
    return (
      <span className="relative size-7 shrink-0">
        {logo.src.map((src, i) => (
          <Image
            key={src}
            src={src}
            alt=""
            width={18}
            height={18}
            unoptimized
            className={`absolute size-[18px] rounded-full object-cover ring-2 ring-bg ${i === 0 ? "left-0 top-0" : "bottom-0 right-0"}`}
          />
        ))}
      </span>
    );
  }
  return (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden ${
        logo.plate ? "h-7 w-12 rounded bg-white/90" : "size-7 rounded-full bg-surface-2"
      }`}
    >
      {/* width/height must match the CSS size, or next/image warns about a modified aspect ratio */}
      <Image
        src={logo.src[0]}
        alt=""
        width={logo.plate ? 40 : 16}
        height={logo.plate ? 20 : 16}
        unoptimized
        className={`object-contain ${logo.plate ? "h-5 w-10" : "size-4"}`}
      />
    </span>
  );
}

/** Quote strip along the bottom of the hero: hairline cells with mock "live" prices. */
export default function Ticker() {
  const [quotes, setQuotes] = useState<Quote[]>(() => tickers.map((t) => ({ ...t, price: t.base, openChange: t.change })));

  // Random-walk the prices so the strip feels live
  useEffect(() => {
    const id = setInterval(() => {
      setQuotes((qs) =>
        qs.map((q) => {
          const step = (Math.random() - 0.5) * q.base * 0.0016;
          const price = q.price + step;
          return { ...q, price, change: ((price - q.base) / q.base) * 100 + q.openChange };
        }),
      );
    }, 1800);
    return () => clearInterval(id);
  }, []);

  const row = [...quotes, ...quotes];

  return (
    <div
      className="relative w-full overflow-hidden border-t border-line bg-bg/70 backdrop-blur-sm [mask-image:linear-gradient(90deg,transparent,#000_6%,#000_94%,transparent)]"
      aria-label="Market ticker (demo data)"
    >
      <div className="flex w-max animate-[marquee_60s_linear_infinite] hover:[animation-play-state:paused]">
        {row.map((q, i) => {
          const up = q.change >= 0;
          return (
            <div
              key={`${q.symbol}-${i}`}
              aria-hidden={i >= quotes.length}
              className="flex min-w-[230px] items-center gap-3 border-r border-line px-5 py-3.5"
            >
              <TickerLogo logo={q.logo} />
              <div className="leading-tight">
                <p className="text-[13px] font-medium">{q.name}</p>
                <p className="mt-0.5 font-mono text-xs tabular-nums text-fg/70">
                  {q.currency}
                  {fmt(q.price)}{" "}
                  <span className={up ? "text-up" : "text-down"}>
                    {up ? "+" : "−"}
                    {Math.abs(q.change).toFixed(2)}%
                  </span>
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
