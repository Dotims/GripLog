import type { BetterAuthPlugin } from "better-auth";
import { APIError, createAuthEndpoint } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";

export const DEMO_SIGN_IN_PATH = "/sign-in/demo";

/**
 * POST /sign-in/demo starts a one-day session for the shared demo account.
 * Visitors get in with one click, and there is no password to publish or to guess.
 * Like every POST of the auth routes it takes JSON, here an empty object.
 */
export const demoSignIn = (email: string) =>
  ({
    id: "demo-sign-in",
    endpoints: {
      signInDemo: createAuthEndpoint(DEMO_SIGN_IN_PATH, { method: "POST" }, async (ctx) => {
        const found = await ctx.context.internalAdapter.findUserByEmail(email);
        if (!found) {
          throw new APIError("NOT_FOUND", { message: "The demo account is not set up yet" });
        }
        const { user } = found;
        // Every visitor adds a session to this one account, so the expired ones are cleared here.
        await ctx.context.adapter.deleteMany({
          model: "session",
          where: [
            { field: "userId", value: user.id },
            { field: "expiresAt", operator: "lt", value: new Date() },
          ],
        });
        // "Do not remember me": the session ends after a day and is never extended.
        // No address or browser is kept: the account is shared, its sessions are nobody's.
        const session = await ctx.context.internalAdapter.createSession(user.id, true, {
          ipAddress: "",
          userAgent: "",
        });
        if (!session) {
          throw new APIError("INTERNAL_SERVER_ERROR", { message: "Could not start a session" });
        }
        await setSessionCookie(ctx, { session, user }, true);
        return ctx.json({
          token: session.token,
          user: { id: user.id, name: user.name, email: user.email },
        });
      }),
    },
    rateLimit: [{ pathMatcher: (path) => path === DEMO_SIGN_IN_PATH, window: 60, max: 10 }],
  }) satisfies BetterAuthPlugin;
