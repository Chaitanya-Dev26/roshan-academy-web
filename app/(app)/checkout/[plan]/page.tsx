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
    <div className="mx-auto max-w-[640px] px-5 py-12 md:py-16">
      <Link href="/billing" className="text-sm text-muted transition-colors hover:text-fg">
        ← All plans
      </Link>
      <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.2em] text-muted">Checkout</p>
      <h1 className="mt-2 text-[clamp(2rem,4vw,3rem)] font-semibold leading-tight tracking-[-0.04em]">
        {tierLabels[p.tier]} <span className="font-serif font-normal italic">{p.interval}.</span>
      </h1>

      <section className="mt-8 rounded-2xl border border-line bg-white/[0.015] p-6">
        <p className="text-4xl font-semibold tracking-[-0.03em]">
          {inr(p.amountPaise)}
          <span className="ml-1 text-base font-normal text-muted">/ {per}</span>
        </p>
        {features.length > 0 && (
          <ul className="mt-6 space-y-2.5 text-sm text-fg/75">
            {features.map((f) => (
              <li key={f} className="flex gap-3">
                <CheckIcon className="mt-0.5 size-4 shrink-0 text-up" />
                {f}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-8 border-t border-line pt-6">
          {existing ? (
            <Notice tone="info">
              You already have a plan. <Link href="/billing" className="underline underline-offset-4">Manage it on the Billing page</Link>.
            </Notice>
          ) : !razorpayEnabled || !p.razorpayPlanId ? (
            <Notice tone="info">Payments aren&apos;t switched on yet. Please check back soon.</Notice>
          ) : (
            <CheckoutButton planSlug={p.slug} label={`Pay ${inr(p.amountPaise)} with Razorpay`} />
          )}
          <p className="mt-5 text-xs leading-relaxed text-muted">
            Renews automatically every {per} with UPI Autopay or your card until you cancel. Cancel anytime from Billing and keep access until the end of the
            period you paid for. Prices in INR.
            {p.amountPaise > AFA_LIMIT_PAISE && " Because this is above ₹15,000, your bank will ask you to approve each renewal with an OTP or UPI PIN."}
          </p>
        </div>
      </section>
    </div>
  );
}
