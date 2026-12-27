import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/LegalPage";
import { business } from "@/lib/content";

export const metadata: Metadata = { title: "Refund & Cancellation Policy" };

// Rule from 27 Dec 2026: no refunds, except for double or wrong charges. Roshan still has to confirm it, and a lawyer
// has to check the text. Billing, checkout, the terms, the FAQ and the cancellation email say the same.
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
              renewal stops right away and no further payments are taken. You can keep watching until the end of the month or year you&apos;ve paid for.
            </>,
          ],
        },
        {
          heading: "Refunds",
          body: [
            "Payments aren't refunded. That includes the month or year that's already running when you cancel. You can watch the free lessons first, to see if the course is right for you.",
            "Double or wrong charges are the exception: if you were charged twice or by mistake, we'll refund the extra charge in full.",
          ],
        },
        {
          heading: "How refunds are paid",
          body: [
            "A refund for a double or wrong charge goes back to the original payment method through Razorpay, usually within 5 to 7 working days, depending on your bank.",
          ],
        },
        {
          heading: "When access ends",
          body: [
            "If you cancel, the paid lessons lock when the time you've paid for is over. If a payment is returned to you, the access it paid for ends then. Your account, progress and free-preview lessons stay available.",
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
