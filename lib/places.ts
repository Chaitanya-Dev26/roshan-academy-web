// The names of our pages, as people know them. Pure: used on the server and in the browser's reports.

export type Place = {
  /** After "The": "Billing page" */
  name: string;
  admin?: true;
};

const pages: [RegExp, string][] = [
  [/^\/$/, "homepage"],
  [/^\/dashboard$/, "Dashboard"],
  [/^\/learn$/, "Course page"],
  [/^\/learn\/[^/]+$/, "page of a module"],
  [/^\/learn\/[^/]+\/[^/]+$/, "video page"],
  [/^\/progress$/, "Progress page"],
  [/^\/account$/, "Settings page"],
  [/^\/billing$/, "Billing page"],
  [/^\/checkout\/[^/]+$/, "checkout page"],
  [/^\/login$/, "login page"],
  [/^\/signup$/, "sign-up page"],
  [/^\/verify-email$/, "“Check your inbox” page"],
  [/^\/(forgot|reset)-password$/, "page for a new password"],
  [/^\/contact$/, "contact page"],
  [/^\/(privacy|terms|refunds)$/, "legal page"],
  [/^\/admin$/, "admin's Overview"],
  [/^\/admin\/content$/, "admin's Modules page"],
  [/^\/admin\/content\/[^/]+$/, "admin's page of a module"],
  [/^\/admin\/content\/[^/]+\/[^/]+$/, "admin's page of a sub module"],
  [/^\/admin\/students$/, "admin's Students page"],
  [/^\/admin\/students\/[^/]+$/, "admin's page of a student"],
  [/^\/admin\/subscriptions$/, "admin's Subscriptions page"],
  [/^\/admin\/subscriptions\/payments$/, "admin's Payments page"],
  [/^\/admin\/announcements$/, "admin's Announcements page"],
  [/^\/admin\/problems$/, "admin's Problems page"],
];

/** Everything that works without a page of its own, as the start of a sentence: "The search didn't work." */
const parts: [RegExp, string][] = [
  [/^\/api\/auth(\/|$)/, "Logging in or signing up"],
  [/^\/api\/progress$/, "Saving how far a student has watched"],
  [/^\/api\/search$/, "The search"],
  [/^\/api\/covers(\/|$)/, "Loading a picture"],
  [/^\/api\/webhooks\/bunny$/, "Reading a message from Bunny about a video"],
  [/^\/api\/webhooks\/razorpay$/, "Reading a message from Razorpay about a payment"],
  [/^\/api\/report$/, "Reporting a problem"],
  [/^\/checkout(\/|$)/, "Checking a payment"],
  [/^\/billing$/, "Checking a plan with Razorpay"],
];

/** Next's name of a route ("/app/(app)/billing/page") or an address in the browser ("/billing?x=1") → "/billing" */
export function cleanPath(path: string) {
  const parts = path
    .split(/[?#]/)[0]!
    .replace(/^\/app(?=\/|$)/, "")
    .split("/")
    .filter((p) => p && !/^\(.*\)$/.test(p));
  if (/^(page|route)$/.test(parts.at(-1) ?? "")) parts.pop();
  return `/${parts.join("/")}`;
}

/** Null for an address that isn't one of our pages, so nobody can put their own words into our emails */
export function pageAt(path: string): Place | null {
  const clean = cleanPath(path);
  const found = pages.find(([is]) => is.test(clean));
  return found ? { name: found[1], ...(/^\/admin(\/|$)/.test(clean) && { admin: true as const }) } : null;
}

export const partAt = (path: string) => parts.find(([is]) => is.test(cleanPath(path)))?.[1] ?? "Something in the background";
