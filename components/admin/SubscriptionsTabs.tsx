import { PageTabs } from "@/components/kit/ui";

export const SubscriptionsTabs = ({ active }: { active: "subscribers" | "payments" }) => (
  <PageTabs
    label="Subscriptions"
    items={[
      { href: "/admin/subscriptions", label: "Subscribers", active: active === "subscribers" },
      { href: "/admin/subscriptions/payments", label: "Payments", active: active === "payments" },
    ]}
  />
);
