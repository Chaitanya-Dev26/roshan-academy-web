"use client";

import { useSearchParams } from "next/navigation";
import { AuthHeading } from "./AuthShell";

/** Heading for /verify-email that matches the state the page is in. */
export default function VerifyHeading() {
  const params = useSearchParams();
  if (params.get("error")) return <AuthHeading pre="Link" accent="expired." />;
  if (params.get("verified") === "1") return <AuthHeading pre="You're all" accent="set." />;
  if (params.get("unverified") === "1") return <AuthHeading pre="Verify your" accent="email." />;
  return <AuthHeading pre="Check your" accent="inbox." />;
}
