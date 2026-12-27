import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { plan } from "@/db/schema";
import { getSession, requireUser } from "@/lib/session";
import { razorpayTestMode } from "@/lib/env";
import { blockingSubscription, inr, paymentsOpenFor } from "@/lib/billing";
import { pricing } from "@/lib/content";
import { tierLabels } from "@/lib/course-meta";
import { CheckoutButton } from "@/components/billing/CheckoutButton";
import { Icon } from "@/components/kit/icons";
import { link } from "@/components/kit/styles";
import { Card, Notice, PageHead, PageSkeleton } from "@/components/kit/ui";

export const metadata: Metadata = { title: "Checkout" };

/** Above this, RBI rules make banks ask the student to approve each renewal (OTP / UPI PIN) */
const AFA_LIMIT_PAISE = 15000_00;

export default function CheckoutPage({ params }: PageProps<"/checkout/[plan]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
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
    <div className="mx-auto w-full max-w-[640px] px-4 py-6 sm:px-6 lg:py-8">
      <PageHead title={`${tierLabels[p.tier]} plan · ${p.interval === "monthly" ? "Monthly" : "Yearly"}`} back={{ href: "/billing", label: "All plans" }} />
      <Card flush>
        {features.length > 0 && (
          <ul className="space-y-2.5 border-b border-line p-5 text-[14px] text-fg/80 sm:p-6">
            {features.map((f) => (
              <li key={f} className="flex gap-3">
                <Icon name="check" className="mt-0.5 size-4 text-fg" stroke={1.7} />
                {f}
              </li>
            ))}
          </ul>
        )}
        <div className="flex items-baseline justify-between gap-4 px-5 py-4 sm:px-6">
          <span className="text-[15px]">Total today</span>
          <span className="v2-display text-[26px] font-semibold">{inr(p.amountPaise)}</span>
        </div>
        <div className="border-t border-line p-5 sm:p-6">
          {existing ? (
            <Notice>
              You already have a plan.{" "}
              <Link href="/billing" className={link}>
                See it in Billing
              </Link>
            </Notice>
          ) : !paymentsOpenFor(user) || !p.razorpayPlanId ? (
            <Notice>You can&apos;t buy a plan just yet. Payments open soon, so please check back.</Notice>
          ) : (
            <>
              {razorpayTestMode && (
                <div className="mb-4">
                  <Notice>
                    <span className="font-medium">Test payment: no real money is taken.</span> Pay with the card <span className="whitespace-nowrap">4718 6091 0820 4366</span>, any future date and any CVV.
                  </Notice>
                </div>
              )}
              <CheckoutButton planSlug={p.slug} label={`Pay ${inr(p.amountPaise)}`} />
            </>
          )}
          <p className="mt-4 text-[14px] leading-relaxed">
            <span className="font-medium">Renews every {per} until you cancel. Payments aren&apos;t refunded.</span> You can cancel anytime in Billing and keep watching until the end of the {per} you paid for.
          </p>
          <p className="mt-2 text-[13px] leading-relaxed text-muted">
            You pay through Razorpay with UPI Autopay or your card. By paying you agree to our{" "}
            <Link href="/terms" className={link}>
              Terms
            </Link>{" "}
            and{" "}
            <Link href="/refunds" className={link}>
              Refund policy
            </Link>
            .
            {p.amountPaise > AFA_LIMIT_PAISE && " Because this is above ₹15,000, your bank asks you to approve each renewal with an OTP or UPI PIN."}
          </p>
        </div>
      </Card>
    </div>
  );
}
