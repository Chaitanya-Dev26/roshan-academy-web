import type { Breadcrumb, ErrorEvent } from "@sentry/nextjs";

/**
 * What Sentry gets when something fails. The text of a failed database query ends with the values it was called with,
 * such as an email or a login token. Those stay here.
 */
const hideValues = (text: string) => text.replace(/\nparams: [\s\S]*/, "\nparams: hidden");

export function hideQueryValues(event: ErrorEvent) {
  if (event.message) event.message = hideValues(event.message);
  for (const e of event.exception?.values ?? []) if (e.value) e.value = hideValues(e.value);
  return event;
}

/** The same for the timing data: a query that failed carries its error text along */
export function hideSpanValues<T extends { attributes: Record<string, unknown> }>(span: T): T {
  const all: Record<string, unknown> = span.attributes;
  for (const [key, value] of Object.entries(all)) if (typeof value === "string") all[key] = hideValues(value);
  return span;
}

/** Log lines from just before the error can contain the same values, and emails */
export const withoutLogLines = (b: Breadcrumb) => (b.category === "console" ? null : b);
