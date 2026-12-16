import type { Metadata } from "next";
import { Suspense } from "react";
import AuthShell, { AuthHeading } from "@/components/auth/AuthShell";
import VerifyHeading from "@/components/auth/VerifyHeading";
import VerifyEmail from "@/components/auth/VerifyEmail";
import { FormSkeleton, TextLink } from "@/components/auth/fields";

export const metadata: Metadata = { title: "Verify your email" };

export default function VerifyEmailPage() {
  return (
    <AuthShell
      title={
        <Suspense fallback={<AuthHeading pre="Check your" accent="inbox." />}>
          <VerifyHeading />
        </Suspense>
      }
      footer={
        <>
          Wrong address? <TextLink href="/signup">Sign up again</TextLink>
        </>
      }
    >
      <Suspense fallback={<FormSkeleton rows={1} />}>
        <VerifyEmail />
      </Suspense>
    </AuthShell>
  );
}
