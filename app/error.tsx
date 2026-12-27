"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as Sentry from "@sentry/nextjs";
import { messageOf, report } from "@/lib/report";
import { StatusPage, primaryBtn, secondaryBtn } from "@/components/ui/StatusPage";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    // Goes to the browser console; server errors are also in the Vercel logs (match by the reference below)
    console.error(error);
    // An error with a digest happened on the server, which has already reported it, with more details
    if (error instanceof Error && "digest" in error) return;
    Sentry.captureException(error);
    report({ what: "page", path: location.pathname, message: messageOf(error) });
  }, [error]);
  const paying = /^\/(billing|checkout)(\/|$)/.test(usePathname());
  const ref = error instanceof Error && "digest" in error ? String(error.digest) : null;

  return (
    <StatusPage
      code="Error"
      title={{ pre: "Something went", accent: "wrong." }}
      body={`${paying ? "If you've just paid, your payment isn't lost. " : ""}Please try again. If it keeps happening, contact support${ref ? ` and mention reference ${ref}` : ""}.`}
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
