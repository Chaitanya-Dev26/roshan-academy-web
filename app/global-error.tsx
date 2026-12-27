"use client"; // Replaces the root layout when it fails, so it brings its own <html>, <body> and styles

import "./globals.css";
import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";
import { messageOf, report } from "@/lib/report";

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    if (error instanceof Error && "digest" in error) return; // the server has reported it
    Sentry.captureException(error);
    report({ what: "page", path: location.pathname, message: messageOf(error) });
  }, [error]);

  return (
    <html lang="en">
      <body className="antialiased">
        <title>Something went wrong · Roshan Trading Academy</title>
        <main className="grid min-h-svh place-items-center px-5 text-center">
          <div className="max-w-md">
            <h1 className="text-3xl font-semibold tracking-[-0.025em]">Something went wrong</h1>
            <p className="mt-3 text-sm text-fg/65">Please try again in a moment.</p>
            <button
              type="button"
              onClick={() => retry()}
              className="mt-8 inline-flex h-10 items-center rounded-md bg-accent px-5 text-sm font-medium text-white transition-colors hover:bg-accent-soft"
            >
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
