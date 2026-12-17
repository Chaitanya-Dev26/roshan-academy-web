import type { Metadata } from "next";
import { business } from "@/lib/content";

export const metadata: Metadata = { title: "Contact" };

export default function ContactPage() {
  const rows = [
    { label: "Email", value: <a href={`mailto:${business.email}`} className="text-fg underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-fg">{business.email}</a> },
    { label: "Phone", value: <a href={`tel:${business.phone.replace(/\s+/g, "")}`} className="hover:text-fg">{business.phone}</a> },
    { label: "Address", value: business.address },
    { label: "Support hours", value: business.hours },
    { label: "Business name", value: business.legalName },
  ];
  return (
    <div className="mx-auto max-w-[720px] px-5 py-12 md:py-16">
      <h1 className="text-3xl font-semibold tracking-[-0.025em]">Get in touch</h1>
      <p className="mt-3 text-fg/65">Questions about lessons, your plan or a payment? We usually reply within 2 working days.</p>
      {/* PLACEHOLDER details in lib/content.ts → business */}
      <dl className="mt-8 divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
        {rows.map((r) => (
          <div key={r.label} className="grid gap-1 px-5 py-4 sm:grid-cols-[160px_1fr] sm:gap-6">
            <dt className="text-[13px] text-muted sm:pt-px">{r.label}</dt>
            <dd className="text-sm text-fg/85">{r.value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-6 text-sm text-muted">For billing questions, include the email address on your account and the payment date.</p>
    </div>
  );
}
