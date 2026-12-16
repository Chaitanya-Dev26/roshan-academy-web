import * as Sentry from "@sentry/nextjs";

// Runs once per server instance, before it handles requests
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./sentry.server.config");
  }
  if (process.env.NEXT_RUNTIME === "edge") {
    await import("./sentry.edge.config");
  }
}

// Reports errors from Server Components, Route Handlers, Server Actions and the proxy. A no-op while Sentry is off.
export const onRequestError = Sentry.captureRequestError;
