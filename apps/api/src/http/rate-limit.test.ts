import { describe, expect, it } from "vitest";

import { rateLimitKey } from "./client-address";
import { createRateLimiter } from "./rate-limit";

function clock(start = 0) {
  let time = start;
  return { now: () => time, advance: (ms: number) => (time += ms) };
}

describe("createRateLimiter", () => {
  it("allows up to the limit, then refuses with a retry time", () => {
    const { now } = clock();
    const take = createRateLimiter({ max: 3, windowMs: 60_000 }, { now });

    expect(take("a")).toMatchObject({ allowed: true, remaining: 2 });
    expect(take("a")).toMatchObject({ allowed: true, remaining: 1 });
    expect(take("a")).toMatchObject({ allowed: true, remaining: 0 });
    expect(take("a")).toEqual({ allowed: false, remaining: 0, retryAfterSeconds: 60 });
  });

  it("counts every key on its own", () => {
    const { now } = clock();
    const take = createRateLimiter({ max: 1, windowMs: 60_000 }, { now });

    expect(take("a").allowed).toBe(true);
    expect(take("a").allowed).toBe(false);
    expect(take("b").allowed).toBe(true);
  });

  it("does not let a burst at the window boundary pass twice the limit", () => {
    const time = clock(59_000);
    const take = createRateLimiter({ max: 10, windowMs: 60_000 }, time);

    for (let i = 0; i < 10; i += 1) expect(take("a").allowed).toBe(true);
    // One second into the next window 98 % of the previous one still counts: room for one more.
    time.advance(2_000);
    const passed = Array.from({ length: 10 }, () => take("a").allowed).filter(Boolean);
    expect(passed).toHaveLength(1);
  });

  it("lets requests through again as the previous window slides out", () => {
    const time = clock();
    const take = createRateLimiter({ max: 10, windowMs: 60_000 }, time);

    for (let i = 0; i < 10; i += 1) take("a");
    time.advance(90_000);
    // Half of the previous window overlaps: 5 of its 10 requests still count.
    for (let i = 0; i < 5; i += 1) expect(take("a").allowed).toBe(true);
    expect(take("a").allowed).toBe(false);
  });

  it("forgets a key after a full idle window", () => {
    const time = clock();
    const take = createRateLimiter({ max: 2, windowMs: 60_000 }, time);

    take("a");
    take("a");
    time.advance(120_000);
    expect(take("a")).toMatchObject({ allowed: true, remaining: 1 });
  });

  it("stays bounded when callers keep inventing keys", () => {
    const time = clock();
    const take = createRateLimiter({ max: 1, windowMs: 60_000 }, { now: time.now, maxKeys: 100 });

    for (let i = 0; i < 1_000; i += 1) take(`key-${i}`);
    time.advance(180_000);
    // Still answers, and an old key starts from zero instead of holding memory forever.
    expect(take("key-0").allowed).toBe(true);
  });
});

describe("rateLimitKey", () => {
  it("keeps an IPv4 address as it is", () => {
    expect(rateLimitKey("203.0.113.7")).toBe("203.0.113.7");
    expect(rateLimitKey("::ffff:203.0.113.7")).toBe("203.0.113.7");
  });

  it("groups an IPv6 /64 under one key", () => {
    expect(rateLimitKey("2001:db8:cafe:1::17")).toBe("2001:db8:cafe:1::/64");
    expect(rateLimitKey("2001:0db8:cafe:0001:aaaa:bbbb:cccc:dddd")).toBe("2001:db8:cafe:1::/64");
    expect(rateLimitKey("::1")).toBe("0:0:0:0::/64");
  });
});
