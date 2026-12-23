import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

import { loginPath } from "@/lib/redirect";

const PROTECTED = /^\/(?:$|progress(?:\/|$)|workouts(?:\/|$)|settings(?:\/|$))/;

/** Optimistic gate: no session cookie, no dashboard. The API still checks every request for real. */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (!PROTECTED.test(pathname) || getSessionCookie(request)) return NextResponse.next();
  return NextResponse.redirect(new URL(loginPath(pathname + search), request.url));
}

export const config = {
  matcher: ["/", "/progress/:path*", "/workouts/:path*", "/settings/:path*"],
};
