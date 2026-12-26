"use client";

import Link from "next/link";
import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/kit/icons";

export type NavItem = {
  label: string;
  /** Shorter word for the phone tab bar */
  short?: string;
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

function SideList({ items, path }: { items: NavItem[]; path: string }) {
  return (
    <ul className="space-y-0.5">
      {items.map((item) => {
        const active = isActive(path, item);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex h-10 items-center gap-3 rounded-lg px-3 text-[14px] transition-colors ${active ? "bg-[#ededed] font-semibold text-fg" : "font-medium text-fg/65 hover:bg-surface-2 hover:text-fg"}`}
            >
              <Icon name={item.icon} className="size-[18px]" stroke={active ? 1.7 : 1.4} />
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
    <nav aria-label="Sections" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="grid" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map((item) => {
          const active = isActive(path, item);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex h-[60px] flex-col items-center justify-center gap-1 text-[12px] transition-colors ${active ? "font-semibold text-fg" : "font-medium text-muted"}`}
              >
                {active && <span className="absolute inset-x-5 top-0 h-0.5 rounded-b-full bg-fg" aria-hidden />}
                <Icon name={item.icon} className="size-5" stroke={active ? 1.7 : 1.4} />
                {item.short ?? item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * usePathname suspends while prerendering routes with unknown params (e.g. /learn/[module]/[lesson]) under
 * Cache Components: the links render without an active item first, then highlight once the path is known.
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

export const SideNav = withPath(SideList);
export const TabBar = withPath(TabList);
