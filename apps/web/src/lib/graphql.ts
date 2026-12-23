import { loginPath } from "./redirect";

/** The session ended: the page is already on its way to the login screen. */
export class SignedOutError extends Error {
  constructor() {
    super("Your session has ended. Sign in again.");
    this.name = "SignedOutError";
  }
}

export async function graphql<TData>(
  query: string,
  variables?: Record<string, unknown>,
): Promise<TData> {
  const response = await fetch("/graphql", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  if (response.status === 401) {
    window.location.assign(loginPath(window.location.pathname + window.location.search));
    throw new SignedOutError();
  }
  const body = (await response.json().catch(() => null)) as {
    data?: TData;
    errors?: { message: string }[];
  } | null;
  if (body?.errors?.length) throw new Error(body.errors.map((e) => e.message).join("\n"));
  if (!body?.data) throw new Error(`Request failed with ${response.status}`);
  return body.data;
}
