import { demoId, type SyncWorkout } from "@griplog/core";
import { eq } from "drizzle-orm";
import { parse } from "graphql";
import { describe, expect, it } from "vitest";

import { GRAPHQL_BODY_LIMIT } from "../src/app";
import { session } from "../src/db/schema";
import { isOpenToReadOnly } from "../src/graphql/read-only";
import { change, setupTestApp, workout } from "./helpers";

describe("response headers", () => {
  const { app } = setupTestApp();

  it("sends the hardening headers on every API response", async () => {
    const response = await app.request("/sync/pull");

    expect(response.status).toBe(401);
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("x-frame-options")).toBe("SAMEORIGIN");
    expect(response.headers.get("strict-transport-security")).toContain("max-age=");
  });
});

describe("rate limits", () => {
  const { app, signUp } = setupTestApp({
    rateLimits: {
      perAddress: { max: 50, windowMs: 60_000 },
      perUser: { max: 3, windowMs: 60_000 },
    },
  });

  it("answers 429 with a retry time once a user is over the limit, and only for that user", async () => {
    const ada = await signUp("ada@example.com");
    const bob = await signUp("bob@example.com");

    for (let i = 0; i < 3; i += 1) {
      const response = await app.request("/sync/pull", { headers: ada.headers });
      expect(response.status).toBe(200);
    }
    const blocked = await app.request("/sync/pull", { headers: ada.headers });
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(blocked.headers.get("ratelimit-limit")).toBe("3");

    const other = await app.request("/sync/pull", { headers: bob.headers });
    expect(other.status).toBe(200);
  });

  const { app: strict } = setupTestApp({
    rateLimits: {
      perAddress: { max: 2, windowMs: 60_000 },
      perUser: { max: 100, windowMs: 60_000 },
    },
    env: { CLIENT_IP_HEADER: "cloudfront-viewer-address" },
  });
  const { app: guarded, signUp: register } = setupTestApp({
    authRateLimit: true,
    env: { CLIENT_IP_HEADER: "cloudfront-viewer-address" },
  });
  const { app: secondCopy } = setupTestApp({
    authRateLimit: true,
    env: { CLIENT_IP_HEADER: "cloudfront-viewer-address" },
  });

  it("limits callers by address before they are signed in", async () => {
    const from = (address: string) => ({ headers: { "cloudfront-viewer-address": address } });

    expect((await strict.request("/sync/pull", from("203.0.113.7:50123"))).status).toBe(401);
    // Same host, another connection: the port must not open a fresh budget.
    expect((await strict.request("/sync/pull", from("203.0.113.7:50999"))).status).toBe(401);
    expect((await strict.request("/sync/pull", from("203.0.113.7:51000"))).status).toBe(429);
    expect((await strict.request("/sync/pull", from("198.51.100.4:40000"))).status).toBe(401);
    // The health check stays reachable for the platform.
    expect((await strict.request("/health", from("203.0.113.7:51001"))).status).toBe(200);
  });

  it("slows down password guessing on sign-in, one address at a time", async () => {
    await register("carol@example.com");
    const attempt = (address: string) =>
      guarded.request("/api/auth/sign-in/email", {
        method: "POST",
        headers: { "Content-Type": "application/json", "cloudfront-viewer-address": address },
        body: JSON.stringify({ email: "carol@example.com", password: "wrong-password" }),
      });

    const statuses: number[] = [];
    // A new source port on every try, as a CDN reports it: still the same caller.
    for (let i = 0; i < 6; i += 1) {
      statuses.push((await attempt(`203.0.113.9:${50_000 + i}`)).status);
    }

    expect(statuses.slice(0, 5).every((status) => status === 401)).toBe(true);
    expect(statuses[5]).toBe(429);
    expect((await attempt("198.51.100.20:50000")).status).toBe(401);
    expect((await attempt("[2001:db8:cafe:1::17]:50000")).status).toBe(401);
  });

  it("counts sign-in attempts across every running copy of the API", async () => {
    await register("dora@example.com");
    const attempt = (copy: typeof guarded) =>
      copy.request("/api/auth/sign-in/email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "cloudfront-viewer-address": "203.0.113.50:50000",
        },
        body: JSON.stringify({ email: "dora@example.com", password: "wrong-password" }),
      });

    // Five tries spread over two servers are still five tries.
    const statuses = [
      (await attempt(guarded)).status,
      (await attempt(secondCopy)).status,
      (await attempt(guarded)).status,
      (await attempt(secondCopy)).status,
      (await attempt(guarded)).status,
    ];

    expect(statuses).toEqual([401, 401, 401, 401, 401]);
    expect((await attempt(secondCopy)).status).toBe(429);
    expect((await attempt(guarded)).status).toBe(429);
  });

  it("ignores an address header the deployment did not ask for", async () => {
    const response = await strict.request("/sync/pull", {
      headers: { "x-forwarded-for": "198.51.100.99", "x-client-address": "198.51.100.99" },
    });

    // Callers without the trusted header share one budget, whatever they claim to be.
    expect([401, 429]).toContain(response.status);
    const again = await strict.request("/sync/pull", {
      headers: { "x-forwarded-for": "198.51.100.100" },
    });
    const third = await strict.request("/sync/pull", {
      headers: { "x-forwarded-for": "198.51.100.101" },
    });
    expect([again.status, third.status]).toContain(429);
  });
});

describe("origin secret", () => {
  const secret = "only-the-cdn-knows-this-value";
  const { app } = setupTestApp({ env: { ORIGIN_SECRET: secret } });

  it("refuses requests that did not come through the CDN", async () => {
    expect((await app.request("/sync/pull")).status).toBe(403);
    const wrong = await app.request("/sync/pull", { headers: { "x-origin-secret": "guess" } });
    expect(wrong.status).toBe(403);
    const right = await app.request("/sync/pull", { headers: { "x-origin-secret": secret } });
    expect(right.status).toBe(401);
  });

  it("keeps the health check open", async () => {
    expect((await app.request("/health")).status).toBe(200);
  });
});

describe("GraphQL limits", () => {
  const { app, signUp } = setupTestApp();

  async function gql(headers: Record<string, string>, query: string) {
    const response = await app.request("/graphql", {
      method: "POST",
      headers,
      body: JSON.stringify({ query }),
    });
    return {
      status: response.status,
      body: (await response.json()) as { data?: unknown; errors?: { message: string }[] },
    };
  }

  it("rejects a query nested through the user and workout cycle", async () => {
    const { headers } = await signUp("ada@example.com");
    const cycle = (inner: string) => `workouts(first: 1) { items { user { ${inner} } } }`;
    const query = `{ me { ${cycle(cycle(cycle("id")))} } }`;

    const { body } = await gql(headers, query);

    expect(body.data).toBeUndefined();
    expect(body.errors?.[0]?.message).toMatch(/depth/i);
  });

  it("rejects one field aliased dozens of times", async () => {
    const { headers } = await signUp("ada@example.com");
    const aliases = Array.from({ length: 30 }, (_, i) => `a${i}: me { id }`).join(" ");

    const { body } = await gql(headers, `{ ${aliases} }`);

    expect(body.data).toBeUndefined();
    expect(body.errors?.[0]?.message).toMatch(/alias/i);
  });

  it("still answers the queries the apps send", async () => {
    const { headers } = await signUp("ada@example.com");

    const { body } = await gql(
      headers,
      `{ feed(first: 10) { nextCursor items { id user { id name } exercises { name sets { id } } } } }`,
    );

    expect(body.errors).toBeUndefined();
  });

  it("refuses a request body far larger than any real query", async () => {
    const { headers } = await signUp("ada@example.com");
    const response = await app.request("/graphql", {
      method: "POST",
      headers,
      body: JSON.stringify({ query: `{ me { id } } # ${"x".repeat(GRAPHQL_BODY_LIMIT)}` }),
    });

    expect(response.status).toBe(413);
  });
});

describe("shared demo account", () => {
  const DEMO = "demo@example.com";
  const SEED_TOKEN = "seed-token-for-tests-0123456789";
  const { app, signUp } = setupTestApp({ env: { DEMO_EMAIL: DEMO, SEED_TOKEN } });
  const json = (body: unknown) => JSON.stringify(body);

  it("cannot push changes, while other accounts can", async () => {
    const demo = await signUp(DEMO);
    const ada = await signUp("ada@example.com");
    const push = (headers: Record<string, string>) =>
      app.request("/sync/push", {
        method: "POST",
        headers,
        body: json({ changes: [change(workout())] }),
      });

    const refused = await push(demo.headers);
    expect(refused.status).toBe(403);
    expect(await refused.json()).toEqual({
      error: "The demo account is read-only",
      code: "READ_ONLY",
    });
    expect((await push(ada.headers)).status).toBe(200);
    expect((await app.request("/sync/pull", { headers: demo.headers })).status).toBe(200);
  });

  it("cannot change its own password or name, so one visitor cannot lock out the next", async () => {
    const demo = await signUp(DEMO);
    const ada = await signUp("ada@example.com");
    const changePassword = (headers: Record<string, string>) =>
      app.request("/api/auth/change-password", {
        method: "POST",
        headers,
        body: json({ currentPassword: "correct-horse-battery", newPassword: "another-password-1" }),
      });

    expect((await changePassword(demo.headers)).status).toBe(403);
    const rename = await app.request("/api/auth/update-user", {
      method: "POST",
      headers: demo.headers,
      body: json({ name: "Defaced" }),
    });
    expect(rename.status).toBe(403);
    expect((await changePassword(ada.headers)).status).not.toBe(403);
  });

  const gql = async (headers: Record<string, string>, query: string, variables?: object) => {
    const response = await app.request("/graphql", {
      method: "POST",
      headers,
      body: json({ query, variables }),
    });
    return (await response.json()) as {
      data?: Record<string, unknown>;
      errors?: { extensions?: { code?: string } }[];
    };
  };

  it("can still like a workout", async () => {
    const demo = await signUp(DEMO);
    const ada = await signUp("ada@example.com");
    const data = workout();
    await app.request("/sync/push", {
      method: "POST",
      headers: ada.headers,
      body: json({ changes: [change(data)] }),
    });

    const liked = await gql(
      demo.headers,
      `mutation { likeWorkout(workoutId: "${data.id}") { likedByMe } }`,
    );

    expect(liked).toEqual({ data: { likeWorkout: { likedByMe: true } } });
  });

  it("cannot follow anyone, or a stranger's workouts would greet every later visitor", async () => {
    const demo = await signUp(DEMO);
    const mallory = await signUp("mallory@example.com");

    const followed = await gql(
      demo.headers,
      `mutation { follow(userId: "${mallory.userId}") { id } }`,
    );
    const unfollowed = await gql(
      demo.headers,
      `mutation { unfollow(userId: "${mallory.userId}") { id } }`,
    );

    expect(followed.errors?.[0]?.extensions?.code).toBe("READ_ONLY");
    expect(unfollowed.errors?.[0]?.extensions?.code).toBe("READ_ONLY");
  });

  it("finds only the accounts it was set up to follow, while other accounts find everyone", async () => {
    const demo = await signUp(DEMO);
    const ada = await signUp("ada@example.com");
    const seeded = await signUp("ola@example.com", "Ola Seeded");
    await signUp("mallory@example.com", "Mallory");
    await gql(
      { ...demo.headers, "x-seed-token": SEED_TOKEN },
      `mutation($id: ID!) { follow(userId: $id) { id } }`,
      { id: seeded.userId },
    );
    const people = `{
      suggestedUsers { name }
      strangers: searchUsers(query: "mallory") { name }
      seeded: searchUsers(query: "ola") { name }
      following { name }
    }`;

    expect((await gql(demo.headers, people)).data).toEqual({
      suggestedUsers: [],
      strangers: [],
      seeded: [{ name: "Ola Seeded" }],
      following: [{ name: "Ola Seeded" }],
    });
    expect((await gql(ada.headers, people)).data).toMatchObject({
      strangers: [{ name: "Mallory" }],
      seeded: [{ name: "Ola Seeded" }],
      following: [],
    });
  });
});

describe("demo ids", () => {
  const DEMO = "demo@example.com";
  const SEED_TOKEN = "seed-token-for-tests-0123456789";
  const { app, signUp } = setupTestApp({ env: { DEMO_EMAIL: DEMO, SEED_TOKEN } });
  const { app: withoutDemo, signUp: register } = setupTestApp();
  async function push(target: typeof app, headers: Record<string, string>, data: SyncWorkout) {
    const response = await target.request("/sync/push", {
      method: "POST",
      headers,
      body: JSON.stringify({ changes: [change(data)] }),
    });
    return (await response.json()) as { applied: string[]; skipped: string[] };
  }

  it("cannot be taken by another account before the demo data lands on them", async () => {
    const demo = await signUp(DEMO);
    const mallory = await signUp("mallory@example.com");
    const nextWeek = workout({ id: demoId("workout", "upper-a-9999") });
    const inside = workout();
    inside.exercises[0]!.sets[0]!.id = demoId("workout", "upper-a-9999", 0, 0);

    const shouted = workout({ id: demoId("workout", "lower-a-9999").toUpperCase() });
    const shoutedInside = workout();
    shoutedInside.exercises[0]!.id = demoId("workout", "lower-a-9999", 0).toUpperCase();

    // Anyone can work the ids out from the public generator; the server keeps the range.
    expect((await push(app, mallory.headers, nextWeek)).skipped).toHaveLength(1);
    expect((await push(app, mallory.headers, inside)).skipped).toHaveLength(1);
    // Upper case is the same UUID to the database, so it is the same id here.
    expect((await push(app, mallory.headers, shouted)).skipped).toHaveLength(1);
    expect((await push(app, mallory.headers, shoutedInside)).skipped).toHaveLength(1);
    expect((await push(app, mallory.headers, workout())).applied).toHaveLength(1);

    const seeded = await push(app, { ...demo.headers, "x-seed-token": SEED_TOKEN }, nextWeek);
    expect(seeded.applied).toHaveLength(1);
  });

  it("are ordinary ids on a server without a demo account", async () => {
    const ada = await register("ada@example.com");
    const data = workout({ id: demoId("workout", "upper-a-9999") });

    expect((await push(withoutDemo, ada.headers, data)).applied).toHaveLength(1);
  });
});

describe("demo sign-in", () => {
  const DEMO = "demo@example.com";
  const { app, db, signUp } = setupTestApp({ env: { DEMO_EMAIL: DEMO } });
  const { app: limited, signUp: register } = setupTestApp({
    authRateLimit: true,
    env: { DEMO_EMAIL: DEMO },
  });
  const { app: withoutDemo } = setupTestApp();
  // An empty JSON object, as the clients send it: over a socket even an empty POST has a body.
  const enter = (target = app, headers: Record<string, string> = {}) =>
    target.request("/api/auth/sign-in/demo", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: "{}",
    });

  it("lets any visitor in with one request and no password", async () => {
    const demo = await signUp(DEMO, "Alex Demo");

    const response = await enter();

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ user: { id: demo.userId, name: "Alex Demo" } });
    const token = response.headers.get("set-auth-token");
    const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
    expect((await app.request("/sync/pull", { headers })).status).toBe(200);
    // What it opens is still the read-only account.
    const push = await app.request("/sync/push", {
      method: "POST",
      headers,
      body: JSON.stringify({ changes: [change(workout())] }),
    });
    expect(push.status).toBe(403);
  });

  it("works again for a browser that already holds a demo session", async () => {
    await signUp(DEMO);
    const cookie = (await enter()).headers.get("set-cookie")!.split(";")[0]!;

    const again = await enter(app, { Cookie: cookie });

    expect(again.status).toBe(200);
  });

  it("takes JSON only, so a form on another site cannot sign a browser in", async () => {
    await signUp(DEMO);

    const form = await app.request("/api/auth/sign-in/demo", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "a=1",
    });
    const bare = await app.request("/api/auth/sign-in/demo", { method: "POST", body: "" });

    expect(form.status).toBe(415);
    expect(bare.status).toBe(415);
  });

  it("starts sessions that end within a day and clears the expired ones", async () => {
    const demo = await signUp(DEMO);
    await enter();
    const mine = eq(session.userId, demo.userId);
    await db
      .update(session)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(mine);

    await enter();

    const left = await db.select().from(session).where(mine);
    expect(left).toHaveLength(1);
    const lifetimeHours = (left[0]!.expiresAt.getTime() - Date.now()) / 3_600_000;
    expect(lifetimeHours).toBeGreaterThan(23);
    expect(lifetimeHours).toBeLessThanOrEqual(24);
  });

  it("keeps no address or browser on a demo session, and shows nobody the list", async () => {
    const demo = await signUp(DEMO);
    const ada = await signUp("ada@example.com");
    const visitor = await app.request("/api/auth/sign-in/demo", {
      method: "POST",
      headers: { "User-Agent": "Visitor/1.0", "X-Forwarded-For": "203.0.113.77" },
    });
    const headers = { Authorization: `Bearer ${visitor.headers.get("set-auth-token")}` };

    const stored = await db.select().from(session).where(eq(session.userId, demo.userId));
    expect(stored.map((row) => [row.ipAddress, row.userAgent])).toContainEqual(["", ""]);
    // Listing the sessions of a shared account would hand every visitor the tokens of the rest.
    expect((await app.request("/api/auth/list-sessions", { headers })).status).toBe(403);
    expect((await app.request("/api/auth/list-accounts", { headers })).status).toBe(403);
    expect((await app.request("/api/auth/get-session", { headers })).status).toBe(200);
    expect((await app.request("/api/auth/list-sessions", { headers: ada.headers })).status).toBe(
      200,
    );
  });

  it("answers 404 until the account exists, and where no demo is configured", async () => {
    expect((await enter()).status).toBe(404);
    expect((await enter(withoutDemo)).status).toBe(404);
  });

  it("is limited per address like the other ways in", async () => {
    await register(DEMO);
    const statuses: number[] = [];
    for (let i = 0; i < 11; i += 1) statuses.push((await enter(limited)).status);

    expect(statuses.slice(0, 10).every((status) => status === 200)).toBe(true);
    expect(statuses[10]).toBe(429);
  });
});

describe("read-only GraphQL rule", () => {
  it("lets queries and the listed toggles through and stops everything else", () => {
    expect(isOpenToReadOnly(parse(`{ me { id } }`))).toBe(true);
    expect(isOpenToReadOnly(parse(`mutation { likeWorkout(workoutId: "1") { id } }`))).toBe(true);
    expect(isOpenToReadOnly(parse(`mutation { updateProfile(name: "x") { id } }`))).toBe(false);
    expect(
      isOpenToReadOnly(parse(`mutation { likeWorkout(workoutId: "1") { id } rename(to: "x") }`)),
    ).toBe(false);
    expect(isOpenToReadOnly(parse(`mutation { ... on Mutation { rename(to: "x") } }`))).toBe(false);
  });
});

describe("sign-up cap", () => {
  const { app } = setupTestApp({ env: { SIGNUP_DAILY_CAP: "2" } });
  const register = (email: string) =>
    app.request("/api/auth/sign-up/email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: "correct-horse-battery", name: "Test" }),
    });

  it("closes sign-up once the day's accounts are used up", async () => {
    expect((await register("one@example.com")).status).toBe(200);
    expect((await register("two@example.com")).status).toBe(200);
    const third = await register("three@example.com");

    expect(third.status).toBe(429);
    expect(((await third.json()) as { message: string }).message).toMatch(/demo account/);
  });
});
