// Browser error monitoring (Sentry). Runs before hydration. Off until NEXT_PUBLIC_SENTRY_DSN is set.
// Reads process.env directly: lib/env.ts is server-only.
import * as Sentry from "@sentry/nextjs";
import { report } from "./lib/report";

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
    beforeSend(event) {
      const e = event.exception?.values?.at(-1);
      // Nobody caught it, and it's in our own code: browser extensions fail inside our pages too
      const ours = e?.stacktrace?.frames?.at(-1)?.filename?.includes("/_next/static/");
      if (e?.mechanism?.handled === false && ours) report({ what: "script", path: location.pathname, message: `${e.type}: ${e.value}`.slice(0, 300) });
      // The email comes from our server, in plain words. Sentry only sends its own for "error".
      return { ...event, level: "warning" };
    },
  });
}

// Names navigation traces after the route. A no-op while Sentry is off.
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
