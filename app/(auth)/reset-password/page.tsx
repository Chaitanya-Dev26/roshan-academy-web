import type { Metadata } from "next";
import { Suspense } from "react";
import AuthSplit from "@/components/auth/light/AuthSplit";
import PortraitPanel from "@/components/auth/light/PortraitPanel";
import ResetPasswordForm from "@/components/auth/ResetPasswordForm";
import { FormSkeleton } from "@/components/auth/light/fields";

export const metadata: Metadata = { title: "Choose a new password" };

export default function ResetPasswordPage() {
  return (
    <AuthSplit panel={<PortraitPanel quote="Plan the trade. Then trade the plan." />}>
      <Suspense fallback={<FormSkeleton />}>
        <ResetPasswordForm />
      </Suspense>
    </AuthSplit>
  );
}
