import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/LegalPage";
import { business } from "@/lib/content";

export const metadata: Metadata = { title: "Refund & Cancellation Policy" };

// PLACEHOLDER policy: Roshan decides the actual refund rules (e.g. a 7-day window or no refunds)
export default function RefundsPage() {
  return (
    <LegalPage
      title={{ pre: "Refunds &", accent: "cancellation." }}
      intro={<p>You can cancel any time. Here&apos;s what happens to your access and your money when you do.</p>}
      sections={[
        {
          heading: "Cancelling your plan",
          body: [
            <>
              Cancel from the <Link href="/billing" className="text-fg underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-fg">Billing</Link> page whenever you like. The
              cancellation takes effect at the end of your current billing period: you keep full access until then, and no further payments are taken.
            </>,
          ],
        },
        {
          heading: "Refunds",
          body: [
            "First purchase: if you're not happy, email us within 7 days of your first payment and we'll refund it in full. This applies once per person.",
            "Renewals: renewal payments aren't refundable, but you can cancel at any time to stop the next one.",
            "Duplicate or wrong charges: if you were charged twice or by mistake, we'll refund the extra charge in full.",
          ],
        },
        {
          heading: "How refunds are paid",
          body: [
            "Approved refunds go back to the original payment method through Razorpay, usually within 5 to 7 working days, depending on your bank.",
          ],
        },
        {
          heading: "When access ends",
          body: [
            "If a refund is issued, access to paid lessons ends when the refund is processed. Your account, progress and free-preview lessons stay available.",
          ],
        },
        {
          heading: "Contact",
          body: [
            <>
              Email <a href={`mailto:${business.email}`} className="text-fg underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-fg">{business.email}</a> with the email address
              on your account and the payment date. We reply within 2 working days.
            </>,
          ],
        },
      ]}
    />
  );
}
