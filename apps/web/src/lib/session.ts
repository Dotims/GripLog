import "server-only";

import { cookies } from "next/headers";
import { cache } from "react";

import { API_URL, sessionCookieHeader } from "./api";

export type SessionUser = { name: string };

export type SessionState =
  { status: "signed-in"; user: SessionUser } | { status: "signed-out" } | { status: "unavailable" };

export async function requestCookie(): Promise<string> {
  return sessionCookieHeader((await cookies()).getAll());
}

/** Asks the API who the cookie belongs to; cached for one render so the layout and pages share it. */
export const getSession = cache(async (): Promise<SessionState> => {
  const cookie = await requestCookie();
  if (!cookie) return { status: "signed-out" };
  try {
    const response = await fetch(`${API_URL}/api/auth/get-session`, {
      headers: { cookie },
      cache: "no-store",
    });
    if (!response.ok) return { status: "unavailable" };
    const body = (await response.json()) as { user?: { name?: string } } | null;
    if (!body?.user) return { status: "signed-out" };
    return { status: "signed-in", user: { name: body.user.name ?? "" } };
  } catch {
    return { status: "unavailable" };
  }
});
