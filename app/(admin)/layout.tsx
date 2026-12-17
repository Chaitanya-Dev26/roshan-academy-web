import type { Metadata } from "next";
import AppShell from "@/components/app/AppShell";
import type { NavItem } from "@/components/app/NavLinks";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

const admin: NavItem[] = [
  { label: "Overview", href: "/admin", icon: "overview", exact: true },
  { label: "Content", href: "/admin/content", icon: "content" },
  { label: "Students", href: "/admin/students", icon: "students" },
  { label: "Announcements", href: "/admin/announcements", icon: "announce" },
];
const studentView: NavItem = { label: "Student view", href: "/dashboard", icon: "view" };

/**
 * Shell only. The admin check lives in each page (requireAdmin inside a Suspense boundary), because
 * layouts don't re-render when navigating between sibling pages, so a check here wouldn't re-run.
 */
export default function AdminLayout({ children }: LayoutProps<"/">) {
  return (
    <AppShell badge="Admin" groups={[{ items: admin }, { label: "Switch", items: [studentView] }]} mobile={[admin[0]!, admin[1]!, admin[2]!, { ...admin[3]!, label: "News" }, studentView]}>
      {children}
    </AppShell>
  );
}
