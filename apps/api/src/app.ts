import { timingSafeEqual } from "node:crypto";

import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import { logger } from "hono/logger";
import { secureHeaders } from "hono/secure-headers";

import type { Auth } from "./auth";
import type { Database } from "./db/client";
import type { Env } from "./env";
import { CLIENT_ADDRESS_HEADER, clientAddress, rateLimitKey } from "./http/client-address";
import { isOpenToDemo, READ_ONLY_REFUSAL, refuseDemoAccount } from "./http/demo-guard";
import { rateLimit, type RateLimitRule } from "./http/rate-limit";
import type { AppEnv } from "./http/types";
import { createLoaders } from "./graphql/loaders";
import { yoga } from "./graphql/yoga";
import { requireUser } from "./http/require-user";
import { publicRoutes } from "./public/routes";
import { syncRoutes } from "./sync/routes";

export type RateLimits = {
  /** Every request, counted per caller address. */
  perAddress: RateLimitRule;
  /** GraphQL and sync, counted per signed-in user. */
  perUser: RateLimitRule;
};

export const DEFAULT_RATE_LIMITS: RateLimits = {
  perAddress: { max: 300, windowMs: 60_000 },
  perUser: { max: 120, windowMs: 60_000 },
};

type Dependencies = {
  db: Database;
  auth: Auth;
  env: Env;
  log?: boolean;
  /** false turns the limits off, for tests that fire hundreds of requests. */
  rateLimits?: RateLimits | false;
};

// A full batch of typical workouts is a few hundred kB; the phone splits anything larger.
export const PUSH_BODY_LIMIT = 4 * 1024 * 1024;
// The largest query the clients send is under 2 kB.
export const GRAPHQL_BODY_LIMIT = 100 * 1024;

export function createApp({
  db,
  auth,
  env,
  log = false,
  rateLimits = DEFAULT_RATE_LIMITS,
}: Dependencies) {
  const app = new Hono<AppEnv>();
  const production = env.NODE_ENV === "production";

  if (log) app.use(logger());
  app.get("/health", (c) => c.json({ ok: true }));

  const originSecret = env.ORIGIN_SECRET;
  if (originSecret) {
    // Blocks callers that skip the CDN, and with it the CDN's cache and address header.
    app.use("*", async (c, next) => {
      if (!sameSecret(c.req.header("x-origin-secret"), originSecret)) {
        return c.json({ error: "Forbidden" }, 403);
      }
      await next();
    });
  }

  app.use(
    "*",
    secureHeaders({
      // GraphiQL, served outside production, needs inline scripts.
      contentSecurityPolicy: production
        ? { defaultSrc: ["'none'"], frameAncestors: ["'none'"] }
        : undefined,
    }),
  );
  app.use(
    "*",
    cors({
      origin: env.CORS_ORIGINS,
      credentials: true,
      allowHeaders: ["Content-Type", "Authorization"],
      allowMethods: ["GET", "POST", "OPTIONS"],
    }),
  );
  if (rateLimits) {
    app.use(
      "*",
      rateLimit(rateLimits.perAddress, (c) => rateLimitKey(clientAddress(c, env.CLIENT_IP_HEADER))),
    );
  }

  const demoEmail = env.DEMO_EMAIL;
  if (demoEmail) {
    // Otherwise one visitor could change the demo password, or read the sessions of the others.
    app.on(["GET", "POST"], "/api/auth/*", async (c, next) => {
      if (isOpenToDemo(c.req.path)) return next();
      const session = await auth.api.getSession({ headers: c.req.raw.headers });
      if (session?.user.email === demoEmail) return c.json(READ_ONLY_REFUSAL, 403);
      await next();
    });
  }
  app.on(["GET", "POST"], "/api/auth/*", (c) => {
    // The auth library limits by this header. It is set here so a caller cannot pick their own,
    // and without the port a CDN appends, which the library would reject as not an address.
    const headers = new Headers(c.req.raw.headers);
    headers.set(CLIENT_ADDRESS_HEADER, clientAddress(c, env.CLIENT_IP_HEADER));
    return auth.handler(new Request(c.req.raw, { headers }));
  });

  app.use("*", async (c, next) => {
    c.set("db", db);
    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    c.set("user", session?.user ?? null);
    c.set("ownsDemoIds", !demoEmail || session?.user.email === demoEmail);
    await next();
  });

  if (rateLimits) {
    const perUser = rateLimit(rateLimits.perUser, (c) => c.var.user?.id ?? "anonymous");
    app.use("/graphql", perUser);
    app.use("/sync/*", perUser);
  }

  // The seeding script refreshes the demo account's history, so it alone gets past the guard.
  const seedToken = env.SEED_TOKEN;
  const isSeeding = (given: string | undefined) => !!seedToken && sameSecret(given, seedToken);
  app.use("/sync/push", async (c, next) => {
    if (isSeeding(c.req.header("x-seed-token"))) return next();
    return refuseDemoAccount(demoEmail)(c, next);
  });
  app.use(
    "/sync/push",
    bodyLimit({
      maxSize: PUSH_BODY_LIMIT,
      onError: (c) => c.json({ error: "Payload too large" }, 413),
    }),
  );
  app.route("/sync", syncRoutes);
  app.route("/public", publicRoutes);
  app.use(
    "/graphql",
    bodyLimit({
      maxSize: GRAPHQL_BODY_LIMIT,
      onError: (c) => c.json({ error: "Payload too large" }, 413),
    }),
  );
  app.on(["GET", "POST"], "/graphql", requireUser, (c) => {
    const viewer = c.var.user!;
    // Loaders are created per request so their cache never leaks between users.
    return yoga.fetch(c.req.raw, {
      db,
      viewer,
      loaders: createLoaders(db, viewer.id),
      readOnly: viewer.email === demoEmail && !isSeeding(c.req.header("x-seed-token")),
    });
  });

  app.onError((error, c) => {
    if (error instanceof HTTPException) return c.json({ error: error.message }, error.status);
    console.error(error);
    return c.json({ error: "Internal server error" }, 500);
  });

  return app;
}

function sameSecret(given: string | undefined, expected: string): boolean {
  if (!given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export type App = ReturnType<typeof createApp>;
