import Link from "next/link";
import { Suspense } from "react";
import { brand } from "@/lib/content";
import UserMenu from "./UserMenu";

type NavLink = { label: string; href: string };

/** Header for signed-in areas. Static, except the user menu, which streams in once the session is read. */
export default function AppHeader({ links, badge }: { links: NavLink[]; badge?: string }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-6 px-5 md:px-10">
        <div className="flex items-center gap-8">
          <Link href="/dashboard" className="flex items-baseline gap-2">
            <span className="text-base font-semibold tracking-[0.2em]">{brand.name}</span>
            {badge && (
              <span className="rounded-full border border-accent/40 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.15em] text-accent-soft">
                {badge}
              </span>
            )}
          </Link>
          <nav className="hidden items-center gap-1 sm:flex">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="rounded-full px-4 py-2 text-sm text-fg/65 transition-colors hover:bg-white/[0.05] hover:text-fg">
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
        <Suspense fallback={<div className="size-9 animate-pulse rounded-full bg-white/[0.06]" aria-hidden />}>
          <UserMenu />
        </Suspense>
      </div>
      {/* Phones: the same links in a scrollable row under the header */}
      {links.length > 1 && (
        <nav aria-label="Sections" className="-mt-1 flex gap-1 overflow-x-auto px-3 pb-2 sm:hidden">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="shrink-0 rounded-full px-3.5 py-1.5 text-sm text-fg/65 transition-colors hover:bg-white/[0.05] hover:text-fg">
              {l.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
