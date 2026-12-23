import { expo } from "@better-auth/expo";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { bearer } from "better-auth/plugins";
import { count, gt } from "drizzle-orm";

import type { Database } from "./db/client";
import * as schema from "./db/schema";
import { demoSignIn } from "./demo-sign-in";
import type { Env } from "./env";
import { CLIENT_ADDRESS_HEADER } from "./http/client-address";

const DAY_MS = 24 * 60 * 60 * 1000;

export function createAuth(db: Database, env: Env, options: { rateLimit?: boolean } = {}) {
  return betterAuth({
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: {
        user: schema.user,
        session: schema.session,
        account: schema.account,
        verification: schema.verification,
        rateLimit: schema.rateLimit,
      },
    }),
    emailAndPassword: { enabled: true, minPasswordLength: 8 },
    // bearer() lets scripts and the MCP server send a session token.
    plugins: [expo(), bearer(), ...(env.DEMO_EMAIL ? [demoSignIn(env.DEMO_EMAIL)] : [])],
    trustedOrigins: [...env.CORS_ORIGINS, "griplog://", "exp://"],
    rateLimit: {
      enabled: options.rateLimit ?? env.NODE_ENV === "production",
      // In the database, so the count holds when several copies of the API serve one caller.
      storage: "database",
      window: 60,
      max: 100,
      // Password guessing and account farming get a much smaller budget than the default.
      customRules: {
        "/sign-in/email": { window: 60, max: 5 },
        "/sign-up/email": { window: 3600, max: 10 },
      },
    },
    advanced: { ipAddress: { ipAddressHeaders: [CLIENT_ADDRESS_HEADER] } },
    databaseHooks: {
      user: {
        create: {
          before: async () => {
            const cap = env.SIGNUP_DAILY_CAP;
            if (cap === undefined) return;
            const [row] = await db
              .select({ value: count() })
              .from(schema.user)
              .where(gt(schema.user.createdAt, new Date(Date.now() - DAY_MS)));
            if ((row?.value ?? 0) >= cap) {
              throw new APIError("TOO_MANY_REQUESTS", {
                message: "Sign-ups are closed for today. Try the demo account instead.",
              });
            }
          },
        },
      },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;
