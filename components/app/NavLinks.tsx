"use client";

import Link from "next/link";
import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { icons, type IconName } from "./icons";

export type NavItem = {
  label: string;
  href: string;
  icon: IconName;
  /** Other path prefixes that count as this item (e.g. /checkout for Billing) */
  also?: string[];
  /** Only the exact path counts (for section roots like /admin) */
  exact?: boolean;
};

function isActive(path: string, item: NavItem) {
  const match = (p: string) => (item.exact ? path === p : path === p || path.startsWith(`${p}/`));
  return match(item.href) || (item.also ?? []).some(match);
}

/**
 * usePathname suspends while prerendering routes with unknown params (e.g. /learn/[module]/[lesson]) under
 * Cache Components. Each nav renders its links without an active item as the fallback, then highlights once the path is known.
 */
function withPath(List: (p: { items: NavItem[]; path: string }) => React.ReactNode) {
  function Active({ items }: { items: NavItem[] }) {
    return <List items={items} path={usePathname()} />;
  }
  return function Nav({ items }: { items: NavItem[] }) {
    return (
      <Suspense fallback={<List items={items} path="" />}>
        <Active items={items} />
      </Suspense>
    );
  };
}

function SidebarList({ items, path }: { items: NavItem[]; path: string }) {
  return (
    <ul className="space-y-0.5">
      {items.map((item) => {
        const active = isActive(path, item);
        const Icon = icons[item.icon];
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] transition-colors ${
                active ? "bg-surface-2 font-medium text-fg" : "text-fg/60 hover:bg-surface-2/60 hover:text-fg"
              }`}
            >
              <Icon className={`size-4 ${active ? "text-accent-soft" : ""}`} />
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function BottomList({ items, path }: { items: NavItem[]; path: string }) {
  return (
    <nav aria-label="Sections" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="grid" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map((item) => {
          const active = isActive(path, item);
          const Icon = icons[item.icon];
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex h-14 flex-col items-center justify-center gap-1 text-[11px] transition-colors ${active ? "text-fg" : "text-fg/50"}`}
              >
                <Icon className={`size-[18px] ${active ? "text-accent-soft" : ""}`} />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Sidebar links (desktop) */
export const SidebarLinks = withPath(SidebarList);

/** Bottom tab bar (phones) */
export const BottomBar = withPath(BottomList);
