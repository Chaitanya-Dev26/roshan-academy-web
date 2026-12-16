import Link from "next/link";
import { brand, footer } from "@/lib/content";

export default function Footer() {
  return (
    <footer className="relative border-t border-line px-5 pb-10 pt-20 md:px-10">
      <div className="mx-auto max-w-[1600px]">
        <div className="grid gap-12 md:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div>
            <p className="text-2xl font-semibold tracking-[0.2em]">{brand.name}</p>
            <p className="mt-1 font-serif text-xl italic text-muted">{brand.suffix}</p>
          </div>
          {footer.columns.map((c) => (
            <div key={c.title}>
              <p className="mb-4 font-mono text-xs uppercase tracking-widest text-muted">{c.title}</p>
              <ul className="space-y-2.5">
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

        <p className="mt-16 max-w-4xl rounded-2xl border border-line bg-white/[0.02] p-5 text-xs leading-relaxed text-muted">
          {footer.disclaimer}
        </p>

        <div className="mt-10 flex flex-col justify-between gap-3 text-xs text-muted sm:flex-row">
          <p>© {footer.year} {brand.name} {brand.suffix}. All rights reserved.</p>
          <p className="flex flex-wrap gap-x-6 gap-y-2">
            {footer.legal.map((l) => (
              <Link key={l.href} href={l.href} className="hover:text-fg">
                {l.label}
              </Link>
            ))}
          </p>
        </div>
      </div>
    </footer>
  );
}
