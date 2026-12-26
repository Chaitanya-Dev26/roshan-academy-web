"use client";

import Link from "next/link";
import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { icons } from "../icons";
import type { NavItem } from "../NavLinks";

function isActive(path: string, item: NavItem) {
  const match = (p: string) => (item.exact ? path === p : path === p || path.startsWith(`${p}/`));
  return match(item.href) || (item.also ?? []).some(match);
}

function SideList({ items, path }: { items: NavItem[]; path: string }) {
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
              className={`flex h-10 items-center gap-3 rounded-lg px-3 text-[14px] transition-colors ${
                active ? "bg-surface-2 font-medium text-fg" : "text-fg/65 hover:bg-surface-2/60 hover:text-fg"
              }`}
            >
              <Icon className={`size-[18px] ${active ? "text-accent" : ""}`} />
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function TabList({ items, path }: { items: NavItem[]; path: string }) {
  return (
    <nav aria-label="Sections" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <ul className="grid" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map((item) => {
          const active = isActive(path, item);
          const Icon = icons[item.icon];
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex h-[60px] flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${active ? "text-accent" : "text-fg/50"}`}
              >
                <Icon className="size-5" />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

// usePathname can suspend while prerendering dynamic routes: render without an active item until the path is known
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

export const SideNav = withPath(SideList);
export const TabBar = withPath(TabList);
