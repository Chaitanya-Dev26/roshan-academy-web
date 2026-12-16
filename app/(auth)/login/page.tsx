import type { Metadata } from "next";
import { Suspense } from "react";
import AuthShell from "@/components/auth/AuthShell";
import LoginForm from "@/components/auth/LoginForm";
import { FormSkeleton, TextLink } from "@/components/auth/fields";
import AuthSwitchLink from "@/components/auth/AuthSwitchLink";
import { googleEnabled } from "@/lib/env";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <AuthShell
      title={{ pre: "Welcome", accent: "back." }}
      subtitle="Log in to continue your lessons."
      footer={
        <>
          New here? <Suspense fallback={<TextLink href="/signup">Create an account</TextLink>}>
            <AuthSwitchLink href="/signup">Create an account</AuthSwitchLink>
          </Suspense>
        </>
      }
    >
      <Suspense fallback={<FormSkeleton />}>
        <LoginForm google={googleEnabled} />
      </Suspense>
    </AuthShell>
  );
}
