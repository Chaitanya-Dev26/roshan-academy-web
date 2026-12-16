import type { Metadata } from "next";
import AppHeader from "@/components/app/AppHeader";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

/**
 * Header only. The admin check lives in each page (requireAdmin inside a Suspense boundary), because
 * layouts don't re-render when navigating between sibling pages, so a check here wouldn't re-run.
 */
export default function AdminLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-svh">
      <AppHeader badge="Admin" links={[{ label: "Overview", href: "/admin" }, { label: "Content", href: "/admin/content" }, { label: "Students", href: "/admin/students" },{ label: "Student view", href: "/dashboard" }]} />
      <main>{children}</main>
    </div>
  );
}
