import type { Metadata } from "next";
import { Suspense } from "react";
import AuthSplit from "@/components/auth/light/AuthSplit";
import PortraitPanel from "@/components/auth/light/PortraitPanel";
import VerifyEmail from "@/components/auth/VerifyEmail";
import { FormSkeleton } from "@/components/auth/light/fields";

export const metadata: Metadata = { title: "Verify your email" };

export default function VerifyEmailPage() {
  return (
    <AuthSplit panel={<PortraitPanel quote="Learn the process, not the tips." />}>
      <Suspense fallback={<FormSkeleton rows={1} />}>
        <VerifyEmail />
      </Suspense>
    </AuthSplit>
  );
}
