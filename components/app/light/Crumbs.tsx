"use client";

import Link from "next/link";
import { Suspense } from "react";
import { usePathname } from "next/navigation";

type Crumb = { label: string; href?: string };

function crumbsFor(path: string): Crumb[] {
  if (!path) return [];
  if (path.startsWith("/learn/")) return [{ label: "Course", href: "/learn" }, { label: "Module" }];
  if (path.startsWith("/learn")) return [{ label: "Course" }];
  if (path.startsWith("/checkout")) return [{ label: "Billing", href: "/billing" }, { label: "Checkout" }];
  if (path.startsWith("/progress")) return [{ label: "My progress" }];
  if (path.startsWith("/billing")) return [{ label: "Billing" }];
  if (path.startsWith("/account")) return [{ label: "Settings" }];
  return [{ label: "Dashboard" }];
}

function List({ path }: { path: string }) {
  const crumbs = crumbsFor(path);
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex items-center gap-2 text-[14px]">
        {crumbs.map((c, i) => (
          <li key={i} className="flex items-center gap-2">
            {i > 0 && (
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" className="size-3.5 text-fg/30" aria-hidden>
                <path d="m6 3.5 4.5 4.5L6 12.5" />
              </svg>
            )}
            {c.href ? (
              <Link href={c.href} className="text-muted transition-colors hover:text-fg">
                {c.label}
              </Link>
            ) : (
              <span aria-current="page" className="font-medium">
                {c.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

function Active() {
  return <List path={usePathname()} />;
}

/** Where you are, for the top bar */
export default function Crumbs() {
  return (
    <Suspense fallback={<List path="" />}>
      <Active />
    </Suspense>
  );
}
