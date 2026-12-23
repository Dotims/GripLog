import { randomUUID } from "node:crypto";

import AxeBuilder from "@axe-core/playwright";
import { expect, request, test as base, type APIRequestContext, type Page } from "@playwright/test";

export const PASSWORD = "correct-horse-battery";

export type Account = {
  name: string;
  email: string;
  handle: string;
  /** Oldest first: two bench sessions a week apart, then a leg day. */
  workoutIds: [string, string, string];
  storageState: Awaited<ReturnType<APIRequestContext["storageState"]>>;
};

/** Every run makes its own people, so runs never trip over each other's data. */
export function newIdentity(label: string) {
  const id = randomUUID().slice(0, 8);
  return {
    name: `${label} ${id}`,
    email: `${label.toLowerCase()}-${id}@e2e.test`,
    handle: `e2e-${id}`,
  };
}

const DAY_MS = 86_400_000;

function workout(title: string, daysAgo: number, exerciseId: string, sets: [number, number][]) {
  const startedAt = new Date(Date.now() - daysAgo * DAY_MS - 3_600_000);
  const endedAt = new Date(startedAt.getTime() + 52 * 60_000);
  return {
    id: randomUUID(),
    title,
    notes: "Private note that must never reach a public page.",
    startedAt: startedAt.toISOString(),
    endedAt: endedAt.toISOString(),
    routineId: null,
    source: "app",
    updatedAt: endedAt.toISOString(),
    deletedAt: null,
    exercises: [
      {
        id: randomUUID(),
        exerciseId,
        position: 0,
        notes: null,
        supersetId: null,
        sets: sets.map(([weightKg, reps], position) => ({
          id: randomUUID(),
          position,
          type: "normal",
          weightKg,
          reps,
          rpe: null,
          durationSeconds: null,
          distanceMeters: null,
        })),
      },
    ],
  };
}

async function json(response: Awaited<ReturnType<APIRequestContext["post"]>>, what: string) {
  if (!response.ok())
    throw new Error(`${what} failed: ${response.status()} ${await response.text()}`);
  return response.json();
}

/** Signs up and logs three workouts the way the phone does: through /api/auth and /sync. */
async function createAccount(baseURL: string): Promise<Account> {
  const identity = newIdentity("Ola");
  const api = await request.newContext({ baseURL });
  await json(
    await api.post("/api/auth/sign-up/email", {
      data: { name: identity.name, email: identity.email, password: PASSWORD },
    }),
    "Sign up",
  );
  const workouts = [
    workout("Push day", 9, "Barbell_Bench_Press_-_Medium_Grip", [
      [80, 8],
      [80, 7],
    ]),
    workout("Push day again", 2, "Barbell_Bench_Press_-_Medium_Grip", [
      [85, 8],
      [85, 6],
    ]),
    workout("Leg day", 1, "Barbell_Squat", [
      [100, 5],
      [100, 5],
    ]),
  ] as const;
  await json(
    await api.post("/sync/push", {
      data: {
        changes: workouts.map((data) => ({ changeId: randomUUID(), entity: "workout", data })),
      },
    }),
    "Sync push",
  );
  const storageState = await api.storageState();
  await api.dispose();
  return {
    ...identity,
    workoutIds: [workouts[0].id, workouts[1].id, workouts[2].id],
    storageState,
  };
}

type Fixtures = {
  /** A fresh member with three logged workouts and a private profile. */
  account: Account;
  /** A browser tab signed in as that member. */
  member: Page;
};

export const test = base.extend<Fixtures>({
  account: async ({ baseURL }, provide) => {
    if (!baseURL) throw new Error("baseURL is not configured");
    await provide(await createAccount(baseURL));
  },
  member: async ({ browser, account }, provide) => {
    const context = await browser.newContext({ storageState: account.storageState });
    await provide(await context.newPage());
    await context.close();
  },
});

/** WCAG 2.2 AA, the level the app promises. */
export async function expectNoA11yViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    results.violations.map((violation) => ({
      rule: violation.id,
      impact: violation.impact,
      nodes: violation.nodes.map((node) => node.target.join(" ")),
    })),
  ).toEqual([]);
}

export { expect };
