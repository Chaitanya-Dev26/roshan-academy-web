import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/LegalPage";
import { business } from "@/lib/content";

export const metadata: Metadata = { title: "Terms & Conditions" };

export default function TermsPage() {
  return (
    <LegalPage
      title={{ pre: "Terms &", accent: "conditions." }}
      intro={
        <p>
          These terms apply when you use the {business.legalName} website and courses. By creating an account or buying a plan you agree to them. If you
          don&apos;t agree, please don&apos;t use the service.
        </p>
      }
      sections={[
        {
          heading: "Education only, not investment advice",
          body: [
            "All lessons, live sessions, examples and trades shown are for education only. Nothing on this site is a recommendation to buy or sell any security, derivative, currency or crypto asset, and we are not a SEBI-registered investment adviser or research analyst.",
            "Trading involves substantial risk of loss. Past results, including any shown on this site, don't guarantee future results. You are solely responsible for your trading decisions.",
          ],
        },
        {
          heading: "Your account",
          body: [
            "You need an account to watch lessons. Keep your password private and give accurate details. You must be 18 or older.",
            "An account is for one person. Sharing your login, or recording, downloading or re-uploading lessons, isn't allowed, and we may suspend accounts that do so without a refund.",
          ],
        },
        {
          heading: "Plans, payment and auto-renewal",
          body: [
            "Paid plans are billed in Indian Rupees through Razorpay, monthly or yearly. When you subscribe you authorise a recurring payment (UPI Autopay, card or e-mandate) that renews automatically at the end of each period until you cancel.",
            "Your bank may notify you before each renewal and, for renewals above ₹15,000, ask you to approve it with an OTP or UPI PIN, as required by the Reserve Bank of India.",
            "If a renewal payment fails, Razorpay retries it for a few days and your access continues meanwhile. If it still fails, your access is paused until you subscribe again.",
            "We may change prices for new subscriptions. Existing subscriptions keep their price until you cancel.",
          ],
        },
        {
          heading: "Cancelling",
          body: [
            <>
              You can cancel any time from the <Link href="/billing" className="text-fg underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-fg">Billing</Link> page. You keep
              access until the end of the period you&apos;ve paid for, and you won&apos;t be charged again. Payments you&apos;ve already made aren&apos;t refunded, except for double or wrong charges. See our{" "}
              <Link href="/refunds" className="text-fg underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-fg">Refund policy</Link>.
            </>,
          ],
        },
        {
          heading: "Course content",
          body: [
            "All videos, text and materials belong to us or our licensors. Your plan gives you a personal, non-transferable licence to watch them while your plan is active. We may update, add or retire lessons over time.",
          ],
        },
        {
          heading: "Limitation of liability",
          body: [
            "The service is provided as is. To the extent the law allows, we aren't liable for trading losses or for indirect losses arising from your use of the service. Our total liability is limited to the amount you paid us in the 12 months before the claim.",
          ],
        },
        {
          heading: "Changes and governing law",
          body: [
            `We may update these terms and will show the new date at the top of this page. These terms are governed by the laws of India, and disputes are subject to the ${business.jurisdiction}.`,
          ],
        },
        {
          heading: "Contact",
          body: [
            <>
              Questions? Email <a href={`mailto:${business.email}`} className="text-fg underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-fg">{business.email}</a> or see the{" "}
              <Link href="/contact" className="text-fg underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-fg">Contact page</Link>.
            </>,
          ],
        },
      ]}
    />
  );
}
