import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

import { apiUrl } from "@/lib/env";
import { loginPath } from "@/lib/redirect";

const API = /^\/(?:api\/auth|graphql|sync|public)(?:\/|$)/;
const PROTECTED = /^\/(?:$|progress(?:\/|$)|workouts(?:\/|$)|settings(?:\/|$))/;
/** Where the landing page is built. Visitors only ever see it at "/". */
const LANDING = "/welcome";

// On the request's own host, so Next sends the Location as a path: it stays on the site behind a gateway.
const redirectTo = (path: string, request: NextRequest) =>
  NextResponse.redirect(new URL(path, request.url));

function landing(request: NextRequest) {
  const response = NextResponse.rewrite(new URL(LANDING, request.url));
  // Isolation lets the phone app in the frame run SQLite; only a document load carries it.
  response.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  response.headers.set("Cross-Origin-Embedder-Policy", "credentialless");
  return response;
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  // Same origin for the browser: API paths are forwarded to wherever API_URL points right now.
  if (API.test(pathname)) return NextResponse.rewrite(new URL(`${apiUrl()}${pathname}${search}`));
  if (pathname === LANDING) return redirectTo("/", request);
  // Optimistic gate: no session cookie, no dashboard. The API still checks every request for real.
  if (!PROTECTED.test(pathname) || getSessionCookie(request)) return NextResponse.next();
  if (pathname === "/") return landing(request);
  return redirectTo(loginPath(pathname + search), request);
}

export const config = {
  matcher: [
    "/",
    "/welcome",
    "/progress/:path*",
    "/workouts/:path*",
    "/settings/:path*",
    "/api/auth/:path*",
    "/graphql",
    "/sync/:path*",
    "/public/:path*",
  ],
};
