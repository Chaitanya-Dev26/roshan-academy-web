import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import AuthSplit from "@/components/auth/light/AuthSplit";
import PortraitPanel from "@/components/auth/light/PortraitPanel";
import LoginForm from "@/components/auth/LoginForm";
import { FormSkeleton, authLink } from "@/components/auth/light/fields";
import AuthSwitchLink from "@/components/auth/AuthSwitchLink";
import { emailLogin, googleEnabled } from "@/lib/env";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <AuthSplit
      topRight={
        <>
          <span className="max-sm:hidden">New here? </span>
          <Suspense
            fallback={
              <Link href="/signup" className={authLink}>
                Create an account
              </Link>
            }
          >
            <AuthSwitchLink href="/signup" className={authLink}>
              Create an account
            </AuthSwitchLink>
          </Suspense>
        </>
      }
      panel={<PortraitPanel quote="Plan the trade. Then trade the plan." />}
    >
      <Suspense fallback={<FormSkeleton />}>
        <LoginForm google={googleEnabled} emailLogin={emailLogin} />
      </Suspense>
    </AuthSplit>
  );
}
