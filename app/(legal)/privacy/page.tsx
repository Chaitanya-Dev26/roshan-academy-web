import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { business } from "@/lib/content";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <LegalPage
      title={{ pre: "Privacy", accent: "policy." }}
      intro={
        <p>
          This policy explains what personal data {business.legalName} collects, why, and your rights under India&apos;s Digital Personal Data Protection Act,
          2023.
        </p>
      }
      sections={[
        {
          heading: "What we collect",
          body: [
            "Account details: your name, email address, and password (stored only as a secure hash), or your Google profile name, email and picture if you sign in with Google.",
            "Learning data: which lessons you watch, where you stopped, and what you've completed, so we can resume your videos and show your progress.",
            "Billing data: your plan, payment status and payment history. Card, UPI and bank details are entered on Razorpay's checkout and never reach our servers.",
            "Technical data: the device, browser and IP address of your logged-in sessions, to keep your account secure.",
          ],
        },
        {
          heading: "Why we use it",
          body: [
            "To run your account and give you access to the lessons on your plan, to process subscriptions, to send account emails (verification, password reset, payment and cancellation notices), to prevent account sharing and fraud, and to meet legal and tax obligations. We don't sell your data or use it for third-party advertising.",
          ],
        },
        {
          heading: "Who we share it with",
          body: [
            "Only the service providers we need to run the platform, each under their own privacy terms: Razorpay (payments), Bunny.net (video streaming), Resend (email), Vercel (hosting), Neon (database) and Sentry (error monitoring). Some of them process data outside India, for example in Singapore.",
            "We may also disclose data when the law requires it.",
          ],
        },
        {
          heading: "Cookies",
          body: [
            "We use essential cookies only, to keep you logged in. There are no advertising or tracking cookies.",
          ],
        },
        {
          heading: "How long we keep it",
          body: [
            "Account and learning data are kept while your account exists. Billing records are kept for as long as tax law requires (typically 8 years). When you ask us to delete your account, we delete or anonymise everything else.",
          ],
        },
        {
          heading: "Your rights",
          body: [
            `You can ask to see, correct or delete your personal data, or withdraw your consent, by emailing ${business.email}. You can change your name and password on your Account page at any time. If you're not satisfied with our reply, you can complain to the Data Protection Board of India.`,
          ],
        },
        {
          heading: "Grievance officer",
          body: [`${business.legalName}, ${business.address}. Email: ${business.email}. We aim to respond within 7 days.`],
        },
      ]}
    />
  );
}
