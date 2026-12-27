"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Billing just learned something new from Razorpay, but the menu was drawn before that. Draws everything once more. */
export default function RefreshOnce() {
  const router = useRouter();
  useEffect(() => router.refresh(), [router]);
  return null;
}
