import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

/**
 * Fast, optimistic gate: only checks that a session cookie exists (no database call).
 * The real check (valid session, admin role) happens on the server in lib/session.ts.
 */
export function proxy(request: NextRequest) {
  // A button on a page that's already open: its server action checks the login itself and answers with the right page.
  // A redirect from here would look like a broken connection to it.
  const action = request.headers.has("next-action");
  if (!action && !getSessionCookie(request)) {
    const { pathname, search } = request.nextUrl;
    // Visitors arriving at checkout from the pricing section are usually new, so sign up (with a "Log in" link)
    const target = new URL(pathname.startsWith("/checkout") ? "/signup" : "/login", request.url);
    target.searchParams.set("next", pathname + search);
    return NextResponse.redirect(target);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/learn/:path*", "/progress/:path*", "/account/:path*", "/billing/:path*", "/checkout/:path*", "/admin/:path*"],
};
