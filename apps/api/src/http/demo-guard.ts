import { createMiddleware } from "hono/factory";

import type { AppEnv } from "./types";

export const READ_ONLY_MESSAGE = "The demo account is read-only";

/** Auth calls the shared demo account may still make; changing its password is not one of them. */
const AUTH_OPEN_TO_DEMO = new Set([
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
    if (email && c.var.user?.email === email) return c.json({ error: READ_ONLY_MESSAGE }, 403);
    await next();
  });
}
