import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/session";
import { paymentList } from "@/lib/admin";
import { PaymentRow } from "@/components/admin/PaymentRow";
import { SubscriptionsTabs } from "@/components/admin/SubscriptionsTabs";
import { Card, Empty, Page, Pager, PageSkeleton } from "@/components/kit/ui";

export const metadata: Metadata = { title: "Payments" };

export default function PaymentsPage({ searchParams }: PageProps<"/admin/subscriptions/payments">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Payments searchParams={searchParams} />
    </Suspense>
  );
}

async function Payments({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const page = Math.max(1, Number.parseInt(String((await searchParams).page), 10) || 1);
  const { rows, total, pages } = await paymentList({ page });

  return (
    <Page title="Subscriptions" subtitle="Who pays you, what it adds up to, and what needs a look.">
      <SubscriptionsTabs active="payments" />
      <Card id="payments-h" title="Payments" description={total ? `${total.toLocaleString("en-IN")} in total, newest first` : undefined} flush>
        {rows.length === 0 ? (
          <Empty icon="billing" title={total ? "Nothing on this page" : "No payments yet"}>
            First payments and every renewal are listed here.
          </Empty>
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((p) => (
              <PaymentRow key={p.id} payment={p} person={{ id: p.userId, name: p.name, image: p.image }} />
            ))}
          </ul>
        )}
        <Pager page={Math.min(page, pages)} pages={pages} href={(n) => `/admin/subscriptions/payments${n > 1 ? `?page=${n}` : ""}`} />
      </Card>
    </Page>
  );
}
