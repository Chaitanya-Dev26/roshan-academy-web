import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

/**
 * Fast, optimistic gate: only checks that a session cookie exists (no database call).
 * The real check (valid session, admin role) happens on the server in lib/session.ts.
 */
export function proxy(request: NextRequest) {
  if (!getSessionCookie(request)) {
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
