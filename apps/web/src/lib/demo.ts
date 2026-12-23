export type DemoOutcome = "started" | "missing" | "failed";

export const DEMO_MISSING = "This server has no demo account. Create an account instead.";
export const DEMO_FAILED = "The demo did not start. Try again.";
export const NO_ANSWER = "The server did not answer. Check your connection and try again.";

/** No credentials: the API starts a one-day session on its shared read-only account, if it has one. */
export async function startDemo(): Promise<DemoOutcome> {
  // An empty JSON object on purpose: the API refuses any other body as a login-CSRF guard.
  const response = await fetch("/api/auth/sign-in/demo", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  if (response.ok) return "started";
  return response.status === 404 ? "missing" : "failed";
}
