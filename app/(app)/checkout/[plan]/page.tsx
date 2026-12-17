import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { plan } from "@/db/schema";
import { getSession, requireUser } from "@/lib/session";
import { razorpayEnabled } from "@/lib/env";
import { blockingSubscription, inr } from "@/lib/billing";
import { pricing } from "@/lib/content";
import { tierLabels } from "@/lib/course-meta";
import { CheckoutButton } from "@/components/billing/CheckoutButton";
import { CheckIcon, LearnSkeleton } from "@/components/learn/LearnUI";
import { Notice } from "@/components/auth/fields";
import { PageHeader } from "@/components/admin/AdminUI";
import { textLink } from "@/components/ui/styles";

export const metadata: Metadata = { title: "Checkout" };

/** Above this, RBI rules make banks ask the student to approve each renewal (OTP / UPI PIN) */
const AFA_LIMIT_PAISE = 15000_00;

export default function CheckoutPage({ params }: PageProps<"/checkout/[plan]">) {
  return (
    <Suspense fallback={<LearnSkeleton />}>
      <Checkout params={params} />
    </Suspense>
  );
}

async function Checkout({ params }: { params: Promise<{ plan: string }> }) {
  const { plan: slug } = await params;
  const here = `/checkout/${encodeURIComponent(slug)}`;
  // Visitors coming from the pricing section are usually new: sign up first (with a link to log in), then return here
  if (!(await getSession())) redirect(`/signup?${new URLSearchParams({ next: here })}`);
  const user = await requireUser(here);
  const [p] = await db.select().from(plan).where(and(eq(plan.slug, slug), eq(plan.active, true))).limit(1);
  if (!p) notFound();

  const existing = await blockingSubscription(user.id);
  const features = pricing.plans.find((x) => x.name.toLowerCase() === p.tier)?.features ?? [];
  const per = p.interval === "monthly" ? "month" : "year";

  return (
    <div className="mx-auto w-full max-w-[640px] px-5 py-8 md:px-8 lg:py-10">
      <PageHeader title={`${tierLabels[p.tier]} plan · ${p.interval === "monthly" ? "Monthly" : "Yearly"}`} eyebrow="Checkout" back={{ href: "/billing", label: "All plans" }} />

      <section aria-label="Order summary" className="mt-8 overflow-hidden rounded-lg border border-line bg-surface">
        {features.length > 0 && (
          <ul className="space-y-2.5 border-b border-line p-5 text-sm text-fg/75">
            {features.map((f) => (
              <li key={f} className="flex gap-3">
                <CheckIcon className="mt-0.5 size-4 shrink-0 text-fg/50" />
                {f}
              </li>
            ))}
          </ul>
        )}
        <div className="flex items-baseline justify-between gap-4 px-5 py-4">
          <span className="text-sm text-fg/70">Total today</span>
          <span className="font-mono text-2xl font-medium tabular-nums">
            {inr(p.amountPaise)}
            <span className="ml-1 font-sans text-sm font-normal text-muted">/ {per}</span>
          </span>
        </div>

        <div className="border-t border-line p-5">
          {existing ? (
            <Notice tone="info">
              You already have a plan.{" "}
              <Link href="/billing" className={textLink}>
                Manage it on the Billing page
              </Link>
              .
            </Notice>
          ) : !razorpayEnabled || !p.razorpayPlanId ? (
            <Notice tone="info">Payments aren&apos;t switched on yet. Please check back soon.</Notice>
          ) : (
            <CheckoutButton planSlug={p.slug} label={`Pay ${inr(p.amountPaise)} with Razorpay`} />
          )}
          <p className="mt-4 text-xs leading-relaxed text-muted">
            Renews automatically every {per} with UPI Autopay or your card until you cancel. Cancel anytime from Billing and keep access until the end of the
            period you paid for. Prices in INR.
            {p.amountPaise > AFA_LIMIT_PAISE && " Because this is above ₹15,000, your bank will ask you to approve each renewal with an OTP or UPI PIN."}
          </p>
        </div>
      </section>
    </div>
  );
}
