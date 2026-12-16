"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { brand, nav } from "@/lib/content";
import { authClient } from "@/lib/auth-client";

export default function PillNav() {
  const [hovered, setHovered] = useState<number | null>(null);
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
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 ${
        scrolled ? "bg-bg/60 py-3 backdrop-blur-xl" : "py-6"
      }`}
    >
      <div className="mx-auto flex max-w-[1600px] items-center justify-between px-5 md:px-10">
        {/* Logo */}
        <Link href="/" className="flex items-baseline gap-2">
          <span className="text-xl font-semibold tracking-[0.2em]">{brand.name}</span>
          <span className="hidden font-serif text-lg italic text-muted sm:inline">{brand.suffix}</span>
        </Link>

        {/* Center pill nav */}
        <nav
          className="hidden items-center rounded-full border border-line bg-white/[0.03] p-1.5 backdrop-blur-md lg:flex"
          onMouseLeave={() => setHovered(null)}
        >
          {nav.links.map((l, i) => (
            <Link
              key={l.href}
              href={l.href}
              onMouseEnter={() => setHovered(i)}
              className={`relative rounded-full px-5 py-2 text-sm transition-colors duration-300 ${
                hovered === i ? "bg-fg text-bg" : "text-fg/60 hover:text-fg"
              }`}
            >
              {l.label}
            </Link>
          ))}
        </nav>

        {/* Right actions */}
        <div className="flex items-center gap-3">
          <Link
            href={account.href}
            className="hidden rounded-full border border-line px-5 py-2.5 text-sm transition-colors hover:border-fg/40 md:inline-block"
          >
            {account.label}
          </Link>
          <Link
            href={nav.cta.href}
            className="hidden items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-soft sm:inline-flex"
          >
            {nav.cta.label} <span aria-hidden>↗</span>
          </Link>
          <button
            onClick={() => setOpen((o) => !o)}
            className="grid size-11 place-items-center rounded-full border border-line lg:hidden"
            aria-label="Toggle menu"
            aria-expanded={open}
          >
            <span className="relative block h-3 w-5">
              <span className={`absolute left-0 top-0 h-px w-full bg-fg transition-transform duration-300 ${open ? "translate-y-1.5 rotate-45" : ""}`} />
              <span className={`absolute bottom-0 left-0 h-px w-full bg-fg transition-transform duration-300 ${open ? "-translate-y-1.5 -rotate-45" : ""}`} />
            </span>
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      <div
        className={`fixed inset-0 top-0 -z-10 flex flex-col justify-center gap-2 bg-bg/95 px-6 backdrop-blur-xl transition-opacity duration-500 lg:hidden ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        {nav.links.map((l, i) => (
          <Link
            key={l.href}
            href={l.href}
            onClick={() => setOpen(false)}
            className="flex items-baseline gap-4 border-b border-line py-4 text-4xl font-medium"
          >
            <span className="font-mono text-xs text-muted">0{i + 1}</span>
            {l.label}
          </Link>
        ))}
        <Link
          href={account.href}
          onClick={() => setOpen(false)}
          className="mt-8 rounded-full border border-line py-4 text-center font-medium"
        >
          {account.label}
        </Link>
        <Link
          href={nav.cta.href}
          onClick={() => setOpen(false)}
          className="rounded-full bg-accent py-4 text-center font-medium text-white"
        >
          {nav.cta.label} ↗
        </Link>
      </div>
    </header>
  );
}
