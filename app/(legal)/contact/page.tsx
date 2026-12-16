import type { Metadata } from "next";
import { business } from "@/lib/content";

export const metadata: Metadata = { title: "Contact" };

export default function ContactPage() {
  const rows = [
    { label: "Email", value: <a href={`mailto:${business.email}`} className="text-accent-soft underline-offset-4 hover:underline">{business.email}</a> },
    { label: "Phone", value: <a href={`tel:${business.phone.replace(/\s+/g, "")}`} className="hover:text-fg">{business.phone}</a> },
    { label: "Address", value: business.address },
    { label: "Support hours", value: business.hours },
    { label: "Business name", value: business.legalName },
  ];
  return (
    <div className="mx-auto max-w-[760px] px-5 py-14 md:py-20">
      <h1 aria-label="Get in touch." className="text-[clamp(2.25rem,5vw,3.5rem)] font-semibold leading-[1.05] tracking-[-0.04em]">
        Get in <span className="font-serif font-normal italic">touch.</span>
      </h1>
      <p className="mt-4 text-fg/65">Questions about lessons, your plan or a payment? We usually reply within 2 working days.</p>
      {/* PLACEHOLDER details in lib/content.ts → business */}
      <dl className="mt-10 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white/[0.015]">
        {rows.map((r) => (
          <div key={r.label} className="grid gap-1 px-6 py-5 sm:grid-cols-[180px_1fr] sm:gap-6">
            <dt className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted sm:pt-1">{r.label}</dt>
            <dd className="text-[15px] text-fg/85">{r.value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-6 text-sm text-muted">For billing questions, include the email address on your account and the payment date.</p>
    </div>
  );
}
