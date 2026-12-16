"use client"; // Replaces the root layout when it fails, so it brings its own <html>, <body> and styles

import "./globals.css";
import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    Sentry.captureException(error); // a no-op until NEXT_PUBLIC_SENTRY_DSN is set
  }, [error]);

  return (
    <html lang="en">
      <body className="antialiased">
        <title>Something went wrong · Roshan Trading Academy</title>
        <main className="grid min-h-svh place-items-center px-5 text-center">
          <div className="max-w-md">
            <h1 className="text-4xl font-semibold tracking-[-0.03em]">Something went wrong.</h1>
            <p className="mt-4 text-fg/65">Please try again in a moment.</p>
            <button
              type="button"
              onClick={() => retry()}
              className="mt-8 rounded-full bg-accent px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-accent-soft"
            >
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
