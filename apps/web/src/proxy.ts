import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

import { apiUrl } from "@/lib/env";
import { loginPath } from "@/lib/redirect";

const API = /^\/(?:api\/auth|graphql|sync|public)(?:\/|$)/;
const PROTECTED = /^\/(?:$|progress(?:\/|$)|workouts(?:\/|$)|settings(?:\/|$))/;

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  // Same origin for the browser: API paths are forwarded to wherever API_URL points right now.
  if (API.test(pathname)) return NextResponse.rewrite(new URL(`${apiUrl()}${pathname}${search}`));
  // Optimistic gate: no session cookie, no dashboard. The API still checks every request for real.
  if (!PROTECTED.test(pathname) || getSessionCookie(request)) return NextResponse.next();
  return NextResponse.redirect(new URL(loginPath(pathname + search), request.url));
}

export const config = {
  matcher: [
    "/",
    "/progress/:path*",
    "/workouts/:path*",
    "/settings/:path*",
    "/api/auth/:path*",
    "/graphql",
    "/sync/:path*",
    "/public/:path*",
  ],
};
