import { Suspense } from "react";
import "@/app/theme-light.css";
import { mona } from "@/components/landing-v2/fonts";
import Logo from "@/components/landing-v2/Logo";
import UserMenu from "../UserMenu";
import { CommandPalette, SearchButton } from "../CommandPalette";
import type { NavItem } from "../NavLinks";
import { SideNav, TabBar } from "./StudentNav";
import UpgradeNote from "./UpgradeNote";
import Bell, { BellFallback } from "./Bell";
import Crumbs from "./Crumbs";

export type NavGroup = { label: string; items: NavItem[] };

const avatarFallback = <div className="size-9 animate-pulse rounded-full bg-surface-2" aria-hidden />;

/** Signed-in student layout, light theme: sidebar and top bar on desktop; top bar and bottom tabs on phones */
export default function StudentShell({ groups, children }: { groups: NavGroup[]; children: React.ReactNode }) {
  const all = groups.flatMap((g) => g.items);
  return (
    <div className={`theme-light ${mona.variable} min-h-svh lg:pl-60`}>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-line bg-white lg:flex">
        <div className="flex h-16 shrink-0 items-center px-6">
          <Logo href="/dashboard" />
        </div>
        <nav aria-label="Main" className="flex-1 space-y-3 overflow-y-auto px-3 py-3">
          {groups.map((g, i) => (
            <div key={g.label} className={i > 0 ? "border-t border-line pt-3" : ""}>
              <SideNav items={g.items} />
            </div>
          ))}
        </nav>
        <Suspense>
          <UpgradeNote />
        </Suspense>
      </aside>

      {/* Desktop top bar: where you are on the left; search, news and your account on the right */}
      <header className="sticky top-0 z-30 hidden h-16 items-center justify-between gap-6 border-b border-line bg-white/90 px-8 backdrop-blur lg:flex">
        <Crumbs />
        <div className="flex items-center gap-3">
          <div className="w-56">
            <SearchButton variant="sidebar" light />
          </div>
          <Suspense fallback={<BellFallback />}>
            <Bell />
          </Suspense>
          <span className="h-6 w-px bg-line" aria-hidden />
          <Suspense fallback={<div className="h-9 w-36 animate-pulse rounded-xl bg-surface-2" aria-hidden />}>
            <UserMenu variant="bar" light />
          </Suspense>
        </div>
      </header>

      {/* Phone top bar */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-line bg-white/90 px-4 backdrop-blur lg:hidden">
        <Logo href="/dashboard" />
        <div className="flex items-center gap-1.5">
          <SearchButton variant="icon" light />
          <Suspense fallback={<BellFallback />}>
            <Bell />
          </Suspense>
          <Suspense fallback={avatarFallback}>
            <UserMenu variant="compact" light />
          </Suspense>
        </div>
      </header>

      <main className="pb-24 lg:pb-0">{children}</main>
      <TabBar items={all} />
      <CommandPalette light />
    </div>
  );
}
