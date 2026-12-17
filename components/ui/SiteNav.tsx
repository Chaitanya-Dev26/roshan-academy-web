"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { brand, nav } from "@/lib/content";
import { authClient } from "@/lib/auth-client";
import { buttonClass } from "@/components/ui/styles";

export default function SiteNav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  // Checked in the browser so the landing page itself stays static and fast
  const { data: session } = authClient.useSession();
  const account = session ? { label: "Dashboard", href: "/dashboard" } : nav.login;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 border-b transition-[background-color,border-color] duration-500 ${
        scrolled || open ? "border-line bg-bg/80 backdrop-blur-xl" : "border-transparent"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-6 px-5 md:px-10">
        <Link href="/" className="flex items-baseline gap-2.5">
          <span className="text-[15px] font-semibold tracking-[0.18em]">{brand.name}</span>
          <span className="hidden text-sm text-muted sm:inline">{brand.suffix}</span>
        </Link>

        <nav aria-label="Sections" className="hidden items-center gap-8 lg:flex">
          {nav.links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="relative text-sm text-fg/60 transition-colors after:absolute after:-bottom-1.5 after:left-0 after:h-px after:w-full after:origin-left after:scale-x-0 after:bg-fg after:transition-transform after:duration-300 hover:text-fg hover:after:scale-x-100"
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link href={account.href} className={`max-md:hidden ${buttonClass("ghost", "md")}`}>
            {account.label}
          </Link>
          <Link href={nav.cta.href} className={`max-sm:hidden ${buttonClass("primary", "md")}`}>
            {nav.cta.label}
          </Link>
          <button
            onClick={() => setOpen((o) => !o)}
            className="grid size-9 place-items-center rounded-md border border-line-strong bg-surface lg:hidden"
            aria-label="Toggle menu"
            aria-expanded={open}
          >
            <span className="relative block h-2.5 w-4">
              <span className={`absolute left-0 top-0 h-px w-full bg-fg transition-transform duration-300 ${open ? "translate-y-[5px] rotate-45" : ""}`} />
              <span className={`absolute bottom-0 left-0 h-px w-full bg-fg transition-transform duration-300 ${open ? "-translate-y-[4px] -rotate-45" : ""}`} />
            </span>
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      <div
        className={`fixed inset-x-0 bottom-0 top-16 flex flex-col bg-bg px-5 pb-8 pt-4 transition-opacity duration-300 lg:hidden ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <nav aria-label="Sections" className="flex-1">
          {nav.links.map((l, i) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className="flex items-baseline gap-4 border-b border-line py-4 text-2xl font-medium tracking-[-0.02em]"
            >
              <span className="w-4 font-mono text-xs tabular-nums text-muted">{i + 1}</span>
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="grid gap-2">
          <Link href={account.href} onClick={() => setOpen(false)} className={buttonClass("ghost", "xl")}>
            {account.label}
          </Link>
          <Link href={nav.cta.href} onClick={() => setOpen(false)} className={buttonClass("primary", "xl")}>
            {nav.cta.label}
          </Link>
        </div>
      </div>
    </header>
  );
}
