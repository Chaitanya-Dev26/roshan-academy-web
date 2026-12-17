import Link from "next/link";
import { brand, footer } from "@/lib/content";

export default function Footer() {
  return (
    <footer className="relative overflow-hidden border-t border-line px-5 pt-16 md:px-10 md:pt-20">
      <div className="mx-auto max-w-[1600px]">
        <div className="grid gap-12 md:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div>
            <p className="flex items-baseline gap-2.5">
              <span className="text-[15px] font-semibold tracking-[0.18em]">{brand.name}</span>
              <span className="text-sm text-muted">{brand.suffix}</span>
            </p>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-fg/55">Price action, risk and discipline, taught step by step.</p>
          </div>
          {footer.columns.map((c) => (
            <div key={c.title}>
              <p className="mb-4 text-sm text-muted">{c.title}</p>
              <ul className="space-y-2.5 text-sm">
                {c.links.map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} className="text-fg/80 transition-colors hover:text-fg">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <p className="mt-16 max-w-4xl border-t border-line pt-6 text-xs leading-relaxed text-muted">{footer.disclaimer}</p>

        <div className="mt-8 flex flex-col justify-between gap-3 text-xs text-muted sm:flex-row">
          <p>
            © {footer.year} {brand.name} {brand.suffix}. All rights reserved.
          </p>
          <p className="flex flex-wrap gap-x-6 gap-y-2">
            {footer.legal.map((l) => (
              <Link key={l.href} href={l.href} className="transition-colors hover:text-fg">
                {l.label}
              </Link>
            ))}
          </p>
        </div>

        {/* Oversized wordmark, cropped by the page edge */}
        <p aria-hidden className="mt-12 select-none text-center text-[clamp(5rem,21vw,22rem)] font-semibold leading-[0.72] tracking-[-0.06em] text-fg/[0.04]">
          {brand.name}
        </p>
      </div>
    </footer>
  );
}
