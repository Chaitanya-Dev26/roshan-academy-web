import type { Metadata } from "next";
import { Suspense } from "react";
import Shell from "@/components/app/Shell";
import type { NavItem } from "@/components/app/Nav";
import Bell, { BellFallback } from "@/components/app/Bell";
import UpgradeNote from "@/components/app/UpgradeNote";

export const metadata: Metadata = { robots: { index: false, follow: false } };

const groups: NavItem[][] = [
  [
    { label: "Dashboard", short: "Home", href: "/dashboard", icon: "home" },
    { label: "Course", href: "/learn", icon: "course" },
    { label: "Progress", href: "/progress", icon: "chart" },
  ],
  [
    { label: "Billing", href: "/billing", icon: "billing", also: ["/checkout"] },
    { label: "Settings", href: "/account", icon: "account" },
  ],
];

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Shell
      home="/dashboard"
      groups={groups}
      bell={
        <Suspense fallback={<BellFallback />}>
          <Bell />
        </Suspense>
      }
      foot={
        <Suspense>
          <UpgradeNote />
        </Suspense>
      }
    >
      {children}
    </Shell>
  );
}
