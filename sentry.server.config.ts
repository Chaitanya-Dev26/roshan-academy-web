// Server (Node.js) error monitoring. Loaded by instrumentation.ts. Off until NEXT_PUBLIC_SENTRY_DSN is set.
import * as Sentry from "@sentry/nextjs";
import { hideQueryValues, hideSpanValues, withoutLogLines } from "./lib/error-privacy";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
    // Every trace locally (to check the setup), 10% in production (stays within the free plan)
    tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
    // Privacy (DPDP): no IP address or user fields, cookies, query strings (reset tokens), request bodies,
    // database query values or local variables.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: { allow: ["user-agent"] },
      httpBodies: [],
      urlQueryParams: false,
      databaseQueryData: false,
      stackFrameVariables: false,
    },
    beforeSend: hideQueryValues,
    beforeSendSpan: hideSpanValues,
    beforeBreadcrumb: withoutLogLines,
  });
}
