import Link from "next/link";
import { footer } from "@/lib/content";
import { container } from "./ui";

const columns = [
  {
    title: "Learn",
    links: [
      { label: "Curriculum", href: "/#curriculum" },
      { label: "Calculator", href: "/#calculator" },
      { label: "Pricing", href: "/#pricing" },
      { label: "FAQ", href: "/#faq" },
    ],
  },
  {
    title: "Academy",
    links: [
      { label: "Mentor", href: "/#mentor" },
      { label: "Student stories", href: "/#reviews" },
      { label: "Contact", href: "/contact" },
      { label: "Log in", href: "/login" },
    ],
  },
  footer.columns[2], // Social (PLACEHOLDER links)
];

/** The blue site footer. `under`: tucked beneath the final call-to-action card on the home page. */
export default function SiteFooter({ under = false }: { under?: boolean }) {
  return (
    <footer className={`px-2 pb-2 md:px-3 md:pb-3 ${under ? "-mt-32 md:-mt-40" : "mt-16"}`}>
      <div className={`relative overflow-hidden rounded-[24px] bg-accent text-white md:rounded-[32px] ${under ? "pt-44 md:pt-56" : "pt-16 md:pt-20"}`}>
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
  );
}
