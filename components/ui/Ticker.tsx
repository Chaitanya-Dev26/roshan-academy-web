"use client";

import { useEffect, useState } from "react";
import { tickers } from "@/lib/content";

type Quote = (typeof tickers)[number] & { price: number; openChange: number };

function fmt(n: number) {
  return n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Infinite marquee of asset cards with mock "live" prices (Coinmonster-style). */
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
      className="relative w-full overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]"
      aria-label="Market ticker (demo data)"
    >
      <div className="flex w-max animate-[marquee_48s_linear_infinite] gap-3 hover:[animation-play-state:paused]">
        {row.map((q, i) => {
          const up = q.change >= 0;
          return (
            <div
              key={`${q.symbol}-${i}`}
              aria-hidden={i >= quotes.length}
              data-glow
              className="flex min-w-[210px] items-center gap-3 rounded-xl border border-line bg-bg/60 px-4 py-3"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/[0.06] font-mono text-[10px] font-semibold tracking-tight text-fg/80">
                {q.icon}
              </span>
              <div className="leading-tight">
                <p className="text-sm font-medium">
                  {q.name} <span className="text-muted">{q.symbol}</span>
                </p>
                <p className="font-mono text-xs text-fg/70">
                  {q.currency}
                  {fmt(q.price)}{" "}
                  <span className={up ? "text-up" : "text-down"}>
                    {up ? "▲" : "▼"} {Math.abs(q.change).toFixed(2)}%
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
