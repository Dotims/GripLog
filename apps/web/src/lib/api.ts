import "server-only";

/** Server requests read this at start-up; the rewrites in next.config.ts read it at build time. */
export const API_URL = (process.env.API_URL ?? "http://localhost:3000").replace(/\/+$/, "");

const SESSION_COOKIE = /^(__Secure-|__Host-)?better-auth\./;

/** Only the auth cookies travel to the API; everything else the browser sent stays here. */
export function sessionCookieHeader(cookies: readonly { name: string; value: string }[]): string {
  return cookies
    .filter((cookie) => SESSION_COOKIE.test(cookie.name))
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join("; ");
}

export type GraphqlResult<TData> =
  { ok: true; data: TData } | { ok: false; status: number; code: string | null; message: string };

/** GraphQL from the server on behalf of the signed-in user. */
export async function serverGraphql<TData>(
  cookie: string,
  query: string,
  variables?: Record<string, unknown>,
): Promise<GraphqlResult<TData>> {
  const response = await fetch(`${API_URL}/graphql`, {
    method: "POST",
    headers: { "Content-Type": "application/json", cookie },
    body: JSON.stringify({ query, variables }),
    cache: "no-store",
  });
  const body = (await response.json().catch(() => null)) as {
    data?: TData | null;
    errors?: { message: string; extensions?: { code?: string } }[];
  } | null;
  const error = body?.errors?.[0];
  if (error) {
    return {
      ok: false,
      status: response.status,
      code: error.extensions?.code ?? null,
      message: error.message,
    };
  }
  if (!response.ok || !body?.data) {
    return {
      ok: false,
      status: response.status,
      code: null,
      message: `Request failed with ${response.status}`,
    };
  }
  return { ok: true, data: body.data };
}
