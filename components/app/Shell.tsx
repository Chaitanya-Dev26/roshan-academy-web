import Link from "next/link";
import { Suspense } from "react";
import "@/app/theme-mono.css";
import { LogoMark } from "@/components/landing-v2/Logo";
import { Tag } from "@/components/kit/ui";
import UserMenu from "./UserMenu";
import { CommandPalette, SearchButton } from "./CommandPalette";
import { SideNav, TabBar, type NavItem } from "./Nav";

function Brand({ href, badge }: { href: string; badge?: string }) {
  return (
    <span className="flex items-center gap-2.5">
      <Link href={href} className="flex items-center gap-2 rounded" aria-label={`Roshan Trading Academy${badge ? `, ${badge}` : ""}, home`}>
        <LogoMark className="text-fg" />
        <span className="v2-display text-[19px] font-semibold">Roshan</span>
      </Link>
      {badge && <Tag>{badge}</Tag>}
    </span>
  );
}

/**
 * The one signed-in layout, for students and for the admin: sidebar and top bar on wide screens, top bar and
 * bottom tabs on phones. Static except the slots, which stream in once the session is read.
 */
export default function Shell({
  home,
  badge,
  groups,
  bell,
  foot,
  children,
}: {
  /** Where the logo goes */
  home: string;
  badge?: string;
  /** Navigation, split by a hairline between groups */
  groups: NavItem[][];
  /** Announcements, for students */
  bell?: React.ReactNode;
  /** Bottom of the sidebar */
  foot?: React.ReactNode;
  children: React.ReactNode;
}) {
  const area = badge ? "admin" : "student";
  return (
    <div className="theme-mono min-h-svh lg:pl-60">
      <a href="#main" className="sr-only z-50 rounded-lg bg-fg px-4 py-2 text-[14px] text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Skip to content
      </a>

      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-line bg-surface lg:flex">
        <div className="flex h-16 shrink-0 items-center px-5">
          <Brand href={home} badge={badge} />
        </div>
        <nav aria-label="Main" className="flex-1 space-y-3 overflow-y-auto px-3 py-3">
          {groups.map((items, i) => (
            <div key={i} className={i > 0 ? "border-t border-line pt-3" : ""}>
              <SideNav items={items} />
            </div>
          ))}
        </nav>
        {foot}
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-line bg-surface px-4 lg:h-16 lg:px-8">
        <div className="lg:hidden">
          <Brand href={home} badge={badge} />
        </div>
        <div className="hidden w-80 lg:block">
          <SearchButton variant="bar" />
        </div>
        <div className="flex items-center gap-1.5 lg:gap-3">
          <span className="lg:hidden">
            <SearchButton variant="icon" />
          </span>
          {bell}
          <Suspense fallback={<div className="size-9 animate-pulse rounded-full bg-[#ececec] lg:w-40 lg:rounded-lg" aria-hidden />}>
            <UserMenu area={area} />
          </Suspense>
        </div>
      </header>

      <main id="main" className="pb-24 lg:pb-8">
        {children}
      </main>
      <TabBar items={groups.flat()} />
      <CommandPalette />
    </div>
  );
}
