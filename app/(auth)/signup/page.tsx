import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import AuthSplit from "@/components/auth/light/AuthSplit";
import PortraitPanel from "@/components/auth/light/PortraitPanel";
import SignupForm from "@/components/auth/SignupForm";
import { FormSkeleton, authLink } from "@/components/auth/light/fields";
import AuthSwitchLink from "@/components/auth/AuthSwitchLink";
import { emailLogin, googleEnabled } from "@/lib/env";

export const metadata: Metadata = { title: "Create account" };

export default function SignupPage() {
  return (
    <AuthSplit
      title="Create your account"
      subtitle="Free to join. Choose a plan when you're ready."
      topRight={
        <>
          <span className="max-sm:hidden">Already have an account? </span>
          <Suspense
            fallback={
              <Link href="/login" className={authLink}>
                Log in
              </Link>
            }
          >
            <AuthSwitchLink href="/login" className={authLink}>
              Log in
            </AuthSwitchLink>
          </Suspense>
        </>
      }
      panel={<PortraitPanel quote="Learn the process, not the tips." />}
    >
      <Suspense fallback={<FormSkeleton rows={3} />}>
        <SignupForm google={googleEnabled} emailLogin={emailLogin} />
      </Suspense>
    </AuthSplit>
  );
}
