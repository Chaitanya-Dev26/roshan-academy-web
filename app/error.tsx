"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";
import Link from "next/link";
import * as Sentry from "@sentry/nextjs";
import { StatusPage, primaryBtn, secondaryBtn } from "@/components/ui/StatusPage";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    // Goes to the browser console; server errors are also in the Vercel logs (match by the reference below)
    console.error(error);
    Sentry.captureException(error); // a no-op until NEXT_PUBLIC_SENTRY_DSN is set
  }, [error]);
  const ref = error instanceof Error && "digest" in error ? String(error.digest) : null;

  return (
    <StatusPage
      code="Error"
      title={{ pre: "Something went", accent: "wrong." }}
      body={`Please try again. If it keeps happening, contact support${ref ? ` and mention reference ${ref}` : ""}.`}
    >
      <button type="button" onClick={() => retry()} className={primaryBtn}>
        Try again
      </button>
      <Link href="/" className={secondaryBtn}>
        Go to the homepage
      </Link>
    </StatusPage>
  );
}
