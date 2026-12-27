import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";
import { cleanPath } from "@/lib/places";
import { googleTrouble } from "@/lib/problem-texts";
import { solved, tell } from "@/lib/problems";

const handlers = toNextJsHandler(auth);

/**
 * Notices when nobody can log in, and when it works again. Errors of our own are reported in lib/auth.ts (onAPIError).
 * A Google login that didn't work isn't an error there: it goes back to the login page with the reason in the address.
 */
async function watched(request: Request, answer: Promise<Response>) {
  const res = await answer;
  const path = cleanPath(new URL(request.url).pathname);
  if (path === "/api/auth/callback/google") {
    const to = res.headers.get("location");
    // "google" is our own mark for the login page, the other one is the reason
    const code = to && new URL(to, request.url).searchParams.getAll("error").find((e) => e !== "google");
    const trouble = code && googleTrouble(code);
    if (trouble) tell(trouble.kind, { details: { reason: trouble.reason }, technical: `GET /api/auth/callback/google ended with “${/^\w{1,60}$/.test(code) ? code : "another reason"}”` });
    else if (to && !code) solved({ kinds: ["google-down", "login-down"] });
  } else if (path === "/api/auth/sign-in/social" && res.status === 404) {
    tell("google-down", { technical: "POST /api/auth/sign-in/social: Google isn't set up (GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET)" });
  } else if (res.ok && /^\/api\/auth\/sign-(in|up)\/email$/.test(path)) solved({ kinds: ["login-down"] });
  return res;
}

export const GET = (request: Request) => watched(request, handlers.GET(request));
export const POST = (request: Request) => watched(request, handlers.POST(request));
