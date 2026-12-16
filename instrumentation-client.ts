// Browser error monitoring (Sentry). Runs before hydration. Off until NEXT_PUBLIC_SENTRY_DSN is set.
// Reads process.env directly: lib/env.ts is server-only.
import * as Sentry from "@sentry/nextjs";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    // Vercel exposes VERCEL_ENV to the browser as NEXT_PUBLIC_VERCEL_ENV
    environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV,
    // Every trace locally (to check the setup), 10% in production (stays within the free plan)
    tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
    // Privacy (DPDP): no IP address or user fields, cookies, query strings (reset tokens), bodies or local
    // variables. No Session Replay or feedback widget: neither integration is added.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: { allow: ["user-agent"] },
      httpBodies: [],
      urlQueryParams: false,
      stackFrameVariables: false,
    },
  });
}

// Names navigation traces after the route. A no-op while Sentry is off.
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
