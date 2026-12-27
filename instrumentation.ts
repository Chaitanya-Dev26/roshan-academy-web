import type { Instrumentation } from "next";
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

// Errors from pages, buttons (server actions), route handlers and the proxy that nothing else caught
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  const capture = () => Sentry.captureRequestError(error, request, context);
  if (process.env.NEXT_RUNTIME !== "nodejs") return capture();
  const { crashed } = await import("./lib/crash");
  await crashed(error, request, context, capture);
};
