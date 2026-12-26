import type { Metadata } from "next";
import StudentShell, { type NavGroup } from "@/components/app/light/StudentShell";

export const metadata: Metadata = { robots: { index: false, follow: false } };

const groups: NavGroup[] = [
  {
    label: "Learn",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: "home" },
      { label: "Course", href: "/learn", icon: "course" },
      { label: "Progress", href: "/progress", icon: "overview" },
    ],
  },
  {
    label: "Account",
    items: [
      { label: "Billing", href: "/billing", icon: "billing", also: ["/checkout"] },
      { label: "Settings", href: "/account", icon: "account" },
    ],
  },
];

export default function AppLayout({ children }: LayoutProps<"/">) {
  return <StudentShell groups={groups}>{children}</StudentShell>;
}
