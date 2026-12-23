import type { Context } from "hono";
import { createMiddleware } from "hono/factory";

import type { AppEnv } from "./types";

export type RateLimitRule = {
  /** Requests allowed per window. */
  max: number;
  windowMs: number;
};

type Counter = { windowStart: number; current: number; previous: number };

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  /** Seconds until the oldest counted request leaves the window. */
  retryAfterSeconds: number;
};

/**
 * Sliding-window counter: the previous window counts in proportion to how much of it still
 * overlaps, so a burst at a window boundary cannot pass twice the limit.
 */
export function createRateLimiter(
  rule: RateLimitRule,
  options: { now?: () => number; maxKeys?: number } = {},
) {
  const { now = Date.now, maxKeys = 10_000 } = options;
  const counters = new Map<string, Counter>();

  // Forgotten keys would grow without bound, which is its own way to exhaust the process.
  function sweep(time: number) {
    for (const [key, counter] of counters) {
      if (time - counter.windowStart >= 2 * rule.windowMs) counters.delete(key);
    }
    if (counters.size >= maxKeys) counters.clear();
  }

  return function take(key: string): RateLimitResult {
    const time = now();
    const windowStart = Math.floor(time / rule.windowMs) * rule.windowMs;

    let counter = counters.get(key);
    if (!counter) {
      if (counters.size >= maxKeys) sweep(time);
      counter = { windowStart, current: 0, previous: 0 };
      counters.set(key, counter);
    } else if (counter.windowStart !== windowStart) {
      const skippedAWindow = windowStart - counter.windowStart > rule.windowMs;
      counter.previous = skippedAWindow ? 0 : counter.current;
      counter.current = 0;
      counter.windowStart = windowStart;
    }

    const elapsed = (time - windowStart) / rule.windowMs;
    const weighted = counter.previous * (1 - elapsed) + counter.current;
    if (weighted >= rule.max) {
      const retryAfterSeconds = Math.max(1, Math.ceil(((1 - elapsed) * rule.windowMs) / 1000));
      return { allowed: false, remaining: 0, retryAfterSeconds };
    }

    counter.current += 1;
    return {
      allowed: true,
      remaining: Math.max(0, Math.floor(rule.max - weighted - 1)),
      retryAfterSeconds: 0,
    };
  };
}

/**
 * 429 once a key is over its rule. The counters live in this process: several instances each
 * allow the full rule, so the instance count has to be capped where the API is deployed.
 */
export function rateLimit(rule: RateLimitRule, keyOf: (c: Context<AppEnv>) => string) {
  const take = createRateLimiter(rule);
  return createMiddleware<AppEnv>(async (c, next) => {
    const result = take(keyOf(c));
    c.header("RateLimit-Limit", String(rule.max));
    c.header("RateLimit-Remaining", String(result.remaining));
    if (!result.allowed) {
      c.header("Retry-After", String(result.retryAfterSeconds));
      return c.json({ error: "Too many requests" }, 429);
    }
    await next();
  });
}
