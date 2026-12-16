import type { Metadata } from "next";
import { Suspense } from "react";
import AuthShell from "@/components/auth/AuthShell";
import SignupForm from "@/components/auth/SignupForm";
import { FormSkeleton, TextLink } from "@/components/auth/fields";
import AuthSwitchLink from "@/components/auth/AuthSwitchLink";
import { googleEnabled } from "@/lib/env";

export const metadata: Metadata = { title: "Create account" };

export default function SignupPage() {
  return (
    <AuthShell
      title={{ pre: "Start your", accent: "journey." }}
      subtitle="Create a free account. You can choose a plan afterwards."
      footer={
        <>
          Already have an account? <Suspense fallback={<TextLink href="/login">Log in</TextLink>}>
            <AuthSwitchLink href="/login">Log in</AuthSwitchLink>
          </Suspense>
        </>
      }
    >
      <Suspense fallback={<FormSkeleton rows={3} />}>
        <SignupForm google={googleEnabled} />
      </Suspense>
    </AuthShell>
  );
}
