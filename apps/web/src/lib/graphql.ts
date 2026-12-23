import { READ_ONLY, READ_ONLY_MESSAGE } from "./read-only";
import { loginPath } from "./redirect";

/** The session ended: the page is already on its way to the login screen. */
export class SignedOutError extends Error {
  constructor() {
    super("Your session has ended. Sign in again.");
    this.name = "SignedOutError";
  }
}

/** A refusal from the API, with its machine-readable reason when it gave one. */
export class GraphqlError extends Error {
  readonly code: string | null;

  constructor(message: string, code: string | null) {
    super(message);
    this.name = "GraphqlError";
    this.code = code;
  }
}

type GraphqlBody<TData> = {
  data?: TData;
  errors?: { message: string; extensions?: { code?: string } }[];
};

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
  const body = (await response.json().catch(() => null)) as GraphqlBody<TData> | null;
  if (body?.errors?.length) {
    const code = body.errors.find((error) => error.extensions?.code)?.extensions?.code ?? null;
    const message =
      code === READ_ONLY ? READ_ONLY_MESSAGE : body.errors.map((error) => error.message).join("\n");
    throw new GraphqlError(message, code);
  }
  if (!body?.data) throw new Error(`Request failed with ${response.status}`);
  return body.data;
}
