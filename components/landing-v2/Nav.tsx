"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";

const links = [
  { label: "Curriculum", href: "#curriculum" },
  { label: "Calculator", href: "#calculator" },
  { label: "Mentor", href: "#mentor" },
  { label: "Reviews", href: "#reviews" },
  { label: "Pricing", href: "#pricing" },
  { label: "FAQ", href: "#faq" },
];

function ArrowUpRight() {
  return (
    <svg aria-hidden width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3.5 8.5l5-5M4.5 3.5h4v4" />
    </svg>
  );
}

/** Full-width nav that sits inside the hero panel, and turns into a white bar once you scroll */
export default function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const { data: session } = authClient.useSession();
  const account = session ? { label: "Dashboard", href: "/dashboard" } : { label: "Log in", href: "/login" };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const solid = scrolled || open;

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-[padding,background-color,border-color,box-shadow] duration-300 ${
        solid
          ? "border-b border-line bg-white/85 shadow-[0_6px_24px_-16px_rgba(16,24,40,0.25)] backdrop-blur-xl"
          : "border-b border-transparent px-2 pt-2 md:px-3 md:pt-3"
      }`}
    >
      <div className="mx-auto flex h-[68px] max-w-[1200px] items-center justify-between gap-6 px-5 md:px-8">
        <Link href="/landing-v2" className="flex items-center gap-2" aria-label="Roshan Trading Academy, home">
          <svg aria-hidden width="26" height="26" viewBox="0 0 26 26" className="text-accent">
            <rect x="3" y="9" width="4" height="10" rx="1" fill="currentColor" opacity="0.45" />
            <rect x="11" y="5" width="4" height="14" rx="1" fill="currentColor" opacity="0.7" />
            <rect x="19" y="2" width="4" height="13" rx="1" fill="currentColor" />
            <path d="M5 7V5M13 3V2M21 18v4M5 21v2M13 21v3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity="0.6" />
          </svg>
          <span className="v2-display text-[19px] font-semibold">Roshan</span>
        </Link>

        <nav aria-label="Sections" className="flex items-center gap-8 max-lg:hidden">
          {links.map((l) => (
            <a key={l.href} href={l.href} className="text-[14px] text-fg/70 transition-colors hover:text-fg">
              {l.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2.5">
          <Link
            href={account.href}
            className="inline-flex h-10 items-center rounded-full border border-fg/15 bg-white px-5 text-[14px] font-medium text-fg transition-colors hover:border-fg/30 max-sm:hidden"
          >
            {account.label}
          </Link>
          <a
            href="#pricing"
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-accent px-5 text-[14px] font-medium text-white shadow-[0_8px_20px_-8px_rgba(47,91,255,0.8),inset_0_1px_0_rgba(255,255,255,0.25)] transition-colors hover:bg-[#2552f5]"
          >
            Join now <ArrowUpRight />
          </a>
          <button
            onClick={() => setOpen((o) => !o)}
            className="grid size-10 place-items-center rounded-full border border-fg/15 bg-white text-fg/80 lg:hidden"
            aria-label="Toggle menu"
            aria-expanded={open}
          >
            <span className="relative block h-2.5 w-4">
              <span className={`absolute left-0 top-0 h-[1.5px] w-full rounded bg-current transition-transform duration-300 ${open ? "translate-y-[4.5px] rotate-45" : ""}`} />
              <span className={`absolute bottom-0 left-0 h-[1.5px] w-full rounded bg-current transition-transform duration-300 ${open ? "-translate-y-[4.5px] -rotate-45" : ""}`} />
            </span>
          </button>
        </div>
      </div>

      {/* Mobile / tablet menu */}
      <div
        className={`grid transition-[grid-template-rows] duration-300 lg:hidden ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
      >
        <nav aria-label="Sections" className="overflow-hidden">
          <div className="mx-auto max-w-[1200px] px-3 pb-4 md:px-6">
            {[...links, account].map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                tabIndex={open ? 0 : -1}
                className="block rounded-xl px-3 py-3 text-[16px] font-medium text-fg/80 hover:bg-surface-2"
              >
                {l.label}
              </a>
            ))}
          </div>
        </nav>
      </div>
    </header>
  );
}
