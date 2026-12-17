import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

/**
 * Security headers for every response. The CSP is deliberately small: it blocks other sites from framing ours
 * (clickjacking), <base> tag hijacks and plugins. A full script allow-list CSP would need per-request nonces,
 * which turns off static rendering, and would have to track Razorpay's and Bunny's changing domains.
 */
const securityHeaders = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Bunny's allowed-domain check needs our origin, so not "no-referrer"
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
  // HTTPS only for 2 years. Browsers ignore this on http://localhost.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // Keep the dev-only Next badge off the sidebar's account button
  devIndicators: { position: "bottom-right" },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// Sentry build step. Source maps are uploaded only when SENTRY_AUTH_TOKEN is set (with SENTRY_ORG and
// SENTRY_PROJECT); without them the build runs as before. The runtime DSN is read in instrumentation*.ts.
export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  widenClientFileUpload: true,
  sourcemaps: { upload: Boolean(process.env.SENTRY_AUTH_TOKEN) },
  // Don't send Sentry's own build-tool usage data
  telemetry: false,
});
