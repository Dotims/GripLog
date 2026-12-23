import { createMiddleware } from "hono/factory";

import type { AppEnv } from "./types";

export const READ_ONLY_MESSAGE = "The demo account is read-only";
/** Body of the 403. Clients look at the code: for them it means "keep the change, do not retry". */
export const READ_ONLY_REFUSAL = { error: READ_ONLY_MESSAGE, code: "READ_ONLY" } as const;

/**
 * Auth routes the shared demo account may still call. Not among them: changing its password,
 * and listing its sessions, which would show one visitor the tokens of all the others.
 */
const AUTH_OPEN_TO_DEMO = new Set([
  "/api/auth/get-session",
  "/api/auth/sign-in/demo",
  "/api/auth/sign-in/email",
  "/api/auth/sign-up/email",
  "/api/auth/sign-out",
]);

export function isOpenToDemo(path: string): boolean {
  return AUTH_OPEN_TO_DEMO.has(path);
}

/** 403 when the signed-in user is the shared demo account: every visitor sees what it holds. */
export function refuseDemoAccount(email: string | undefined) {
  return createMiddleware<AppEnv>(async (c, next) => {
    if (email && c.var.user?.email === email) return c.json(READ_ONLY_REFUSAL, 403);
    await next();
  });
}
