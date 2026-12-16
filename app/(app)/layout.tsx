import type { Metadata } from "next";
import AppHeader from "@/components/app/AppHeader";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-svh">
      <AppHeader links={[{ label: "Dashboard", href: "/dashboard" }, { label: "Course", href: "/learn" }, { label: "Billing", href: "/billing" }]} />
      <main>{children}</main>
    </div>
  );
}
