import * as Sentry from "@sentry/nextjs";
import type { Instrumentation } from "next";
import { auth } from "@/lib/auth";
import { cleanPath, pageAt } from "@/lib/places";
import { databaseIsDown } from "@/lib/problem-mail";
import { allSaved, tellError } from "@/lib/problems";

type Args = Parameters<Instrumentation.onRequestError>;

/** Who had the page open. Finding that out must never be a problem of its own. */
async function whoAsked(headers: Args[1]["headers"]) {
  const cookie = headers.cookie;
  if (!cookie) return null;
  const asked = auth.api.getSession({ headers: new Headers({ cookie: String(cookie) }) }).catch(() => null);
  return (await Promise.race([asked, new Promise<null>((r) => setTimeout(r, 3000, null))]))?.user ?? null;
}

/** A page or a button that failed on the server, in plain words. `capture` gives Sentry the whole error. */
export async function crashed(error: unknown, request: Args[1], context: Args[2], capture: () => void) {
  // A page that was open while a new version of the site came out, or a robot. Next tells the browser to load again.
  if (error instanceof Error && /Failed to find Server Action/.test(error.message)) return;
  const path = cleanPath(context.routePath);
  const place = `${request.method} ${path}`;
  const page = pageAt(path);
  if (!page || databaseIsDown(error)) tellError(error, place, { capture });
  else {
    const user = await whoAsked(request.headers);
    const by = user?.role === "admin" ? ("admin" as const) : user ? undefined : ("visitor" as const);
    const kind = context.routeType === "action" ? "button-failed" : "page-crashed";
    tellError(error, place, { kind, capture, userId: user?.id, subject: page.name, details: { page: page.name, by } });
  }
  await allSaved();
  await Sentry.flush(2000);
}
