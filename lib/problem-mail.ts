import { after } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { env } from "@/lib/env";
import { emailText, problems, type Details, type ProblemKind } from "@/lib/problem-texts";
import { dayKey } from "@/lib/weeks";

/**
 * Tells Sentry about a problem in plain English. Sentry sends the email (only for the live site, see docs/problems.md).
 * There's no database in here, so it also works while that is down. To save a problem for the admin too, use lib/problems.ts.
 */

const live = process.env.VERCEL_ENV === "production";

/** Sent after the answer, so that no visitor waits for it */
function send() {
  const flush = () => Sentry.flush(2000).then(() => undefined);
  try {
    after(flush);
  } catch {
    void flush(); // not inside a request, e.g. in a test
  }
}

const TEN_MINUTES = 10 * 60 * 1000;
const sent = new Map<string, number>();
/**
 * Sentry's free plan takes 5,000 reports a month and drops the rest. In a long outage every page fails, so each server
 * sends the same thing only once in ten minutes. That leaves room for the important ones.
 */
export function sentLately(key: string, now = Date.now()) {
  if (now - (sent.get(key) ?? -Infinity) < TEN_MINUTES) return true;
  if (sent.size > 500) sent.clear();
  sent.set(key, now);
  return false;
}

/** For tests */
export const forgetSent = () => sent.clear();

export function mailProblem(kind: ProblemKind, about: { userId?: string; subject?: string; details?: Details; technical?: string }) {
  const { shared } = problems[kind] as { shared?: true };
  const who = shared ? "" : (about.subject ?? about.userId ?? "");
  if (sentLately(`${kind}:${who}`)) return;
  Sentry.captureEvent({
    message: emailText(kind, about.details ?? {}, { userId: about.userId, technical: about.technical, site: env.BETTER_AUTH_URL, test: !live }),
    // "error" is what makes Sentry send an email
    level: "error",
    tags: { area: "problem", problem: kind },
    // One email a day for each student or plan, or for everyone together. The same problem again only counts up.
    fingerprint: ["problem", live ? "live" : "test", kind, who, dayKey(new Date())],
    // Sentry only sends emails for "production". With this setting you get them from your own computer too.
    ...(env.PROBLEM_EMAILS && { environment: "production" }),
  });
  send();
}

/** Codes of a database that can't be reached or is shutting down (network, postgres.js, Postgres itself) */
const UNREACHABLE = /^(ECONN\w+|ENOTFOUND|ETIMEDOUT|EAI_AGAIN|EPIPE|EHOSTUNREACH|ENETUNREACH|CONNECT_TIMEOUT|CONNECTION_\w+|08\w{3}|57P0[1-4]|53[0-4]00)$/;

/** Is this because of the database? The reason is often wrapped: the page's error, around the query's, around the network's. */
export function databaseIsDown(error: unknown): boolean {
  for (let e = error as { code?: unknown; cause?: unknown; body?: { cause?: unknown }; name?: unknown; query?: unknown } | null | undefined, depth = 0; e && typeof e === "object" && depth < 6; e = (e.cause ?? e.body?.cause) as typeof e, depth++) {
    if (typeof e.code === "string" && UNREACHABLE.test(e.code)) return true;
  }
  return false;
}

export const mailDatabaseDown = (error: unknown, place: string) => mailProblem("db-down", { technical: `${place}: ${inShort(error)}` });

/** The whole error, for the developer. The plain message is a separate one, so this one sends no email. */
export function keepDetails(error: unknown, area: string, capture: () => void = () => Sentry.captureException(error)) {
  if (sentLately(`${area}:${inShort(error)}`)) return;
  Sentry.withScope((scope) => {
    scope.setLevel("warning");
    scope.setTag("area", area);
    capture();
  });
  send();
}

/** Something small that solves itself. Sentry keeps it for the developer, without an email. */
export function note(error: unknown, area: string) {
  console.warn(`[${area}]`, error);
  Sentry.captureException(error, { level: "warning", tags: { area } });
  send();
}

/** An email address that a service repeats in its answer stays here */
export const withoutEmails = (text: string) => text.replace(/[^\s@<>"'(]+@[^\s@<>"')]+/g, "(an email address)");
export const inShort = (e: unknown) => withoutEmails(e instanceof Error ? firstLine(e) : String(e).slice(0, 160));

/** The text of a failed query ends with its values, such as an email. They stay here. */
const firstLine = (e: Error, depth = 0): string => {
  const cause = e.cause instanceof Error && depth < 4 ? ` (${firstLine(e.cause, depth + 1)})` : "";
  return `${e.message.split("\n")[0]!.slice(0, 160)}${cause}`;
};
