import type { Metadata } from "next";
import FootLink from "@/components/app/FootLink";
import Shell from "@/components/app/Shell";
import type { NavItem } from "@/components/app/Nav";
import UploadTray from "@/components/admin/UploadTray";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin" }, robots: { index: false, follow: false } };

const nav: NavItem[] = [
  { label: "Overview", href: "/admin", icon: "chart", exact: true },
  { label: "Modules", href: "/admin/content", icon: "content" },
  { label: "Students", href: "/admin/students", icon: "students" },
  { label: "Subscriptions", short: "Plans", href: "/admin/subscriptions", icon: "subscriptions" },
  { label: "Announcements", short: "News", href: "/admin/announcements", icon: "announce" },
  { label: "Problems", href: "/admin/problems", icon: "problem" },
];

/**
 * Layout only. The admin check lives in each page (requireAdmin inside a Suspense boundary), because
 * layouts don't re-render when navigating between sibling pages, so a check here wouldn't re-run.
 */
export default function AdminLayout({ children }: LayoutProps<"/">) {
  return (
    <Shell
      home="/admin"
      badge="Admin"
      groups={[nav]}
      foot={<FootLink href="/dashboard" icon="view" label="Student view" />}
    >
      {children}
      {/* Here, not in a page, so uploads stay visible while moving around */}
      <UploadTray />
    </Shell>
  );
}
