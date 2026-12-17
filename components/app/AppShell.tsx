import Link from "next/link";
import { Suspense } from "react";
import { brand } from "@/lib/content";
import UserMenu from "./UserMenu";
import { BottomBar, SidebarLinks, type NavItem } from "./NavLinks";
import { CommandPalette, SearchButton } from "./CommandPalette";

type Group = { label?: string; items: NavItem[] };

function Brand({ badge }: { badge?: string }) {
  return (
    <Link href="/dashboard" className="flex items-center gap-2">
      <span className="text-[13px] font-semibold tracking-[0.18em]">{brand.name}</span>
      {badge && <span className="rounded border border-line-strong px-1.5 py-px text-[11px] text-fg/70">{badge}</span>}
    </Link>
  );
}

const avatarFallback = <div className="size-8 animate-pulse rounded-full bg-surface-2" aria-hidden />;

/**
 * Signed-in layout: a quiet sidebar on desktop; a slim top bar and a bottom tab bar on phones.
 * Static except the user menu, which streams in once the session is read.
 */
export default function AppShell({ groups, mobile, badge, children }: { groups: Group[]; mobile: NavItem[]; badge?: string; children: React.ReactNode }) {
  return (
    <div className="min-h-svh lg:pl-[232px]">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[232px] flex-col border-r border-line bg-surface lg:flex">
        <div className="flex h-14 items-center px-5">
          <Brand badge={badge} />
        </div>
        <div className="px-3 pt-1">
          <SearchButton variant="sidebar" />
        </div>
        <nav aria-label="Main" className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
          {groups.map((g, i) => (
            <div key={i}>
              {g.label && <p className="mb-1.5 px-2.5 text-[11px] font-medium text-muted">{g.label}</p>}
              <SidebarLinks items={g.items} />
            </div>
          ))}
        </nav>
        <div className="border-t border-line p-3">
          <Suspense fallback={<div className="h-11 animate-pulse rounded-md bg-surface-2" aria-hidden />}>
            <UserMenu variant="sidebar" />
          </Suspense>
        </div>
      </aside>

      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-line bg-bg/90 px-5 backdrop-blur lg:hidden">
        <Brand badge={badge} />
        <div className="flex items-center gap-2">
          <SearchButton variant="icon" />
          <Suspense fallback={avatarFallback}>
            <UserMenu variant="compact" />
          </Suspense>
        </div>
      </header>

      <main className="pb-20 lg:pb-0">{children}</main>
      <BottomBar items={mobile} />
      <CommandPalette />
    </div>
  );
}
