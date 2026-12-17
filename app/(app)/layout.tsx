import type { Metadata } from "next";
import AppShell from "@/components/app/AppShell";
import type { NavItem } from "@/components/app/NavLinks";

export const metadata: Metadata = { robots: { index: false, follow: false } };

const items: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: "home" },
  { label: "Course", href: "/learn", icon: "course" },
  { label: "Billing", href: "/billing", icon: "billing", also: ["/checkout"] },
  { label: "Account", href: "/account", icon: "account" },
];

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <AppShell groups={[{ items }]} mobile={items}>
      {children}
    </AppShell>
  );
}
