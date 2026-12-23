import { randomUUID } from "node:crypto";

import { publicProfileSchema, publicWorkoutSchema, type SyncWorkout } from "@griplog/core";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { user } from "../src/db/schema";
import { heatmapRange } from "../src/public/profile";
import { change, setupTestApp, workout } from "./helpers";

const { app, db, signUp } = setupTestApp();

type Headers = Record<string, string>;
type Settings = { handle: string | null; isPublic: boolean };
type GraphQLError = { message: string; extensions?: { code?: string } };

async function gql<T>(headers: Headers, query: string, variables: Record<string, unknown> = {}) {
  const response = await app.request("/graphql", {
    method: "POST",
    headers,
    body: JSON.stringify({ query, variables }),
  });
  return (await response.json()) as { data: T | null; errors?: GraphQLError[] };
}

const UPDATE = /* GraphQL */ `
  mutation ($handle: String, $isPublic: Boolean!) {
    updatePublicProfile(handle: $handle, isPublic: $isPublic) {
      handle
      isPublic
    }
  }
`;

const save = (headers: Headers, settings: Settings) =>
  gql<{ updatePublicProfile: Settings }>(headers, UPDATE, settings);

async function stored(userId: string): Promise<Settings> {
  const [row] = await db
    .select({ handle: user.handle, isPublic: user.isPublic })
    .from(user)
    .where(eq(user.id, userId));
  return row!;
}

async function push(headers: Headers, workouts: SyncWorkout[]) {
  const response = await app.request("/sync/push", {
    method: "POST",
    headers,
    body: JSON.stringify({ changes: workouts.map((w) => change(w)) }),
  });
  expect(response.status).toBe(200);
}

/** A workout with one bench press exercise, `sets` as [weight, reps], on a day of October 2026. */
function bench(day: number, sets: [number, number][], overrides: Partial<SyncWorkout> = {}) {
  return workout({
    title: `Bench ${day}`,
    startedAt: `2026-10-${day}T10:00:00.000Z`,
    endedAt: `2026-10-${day}T11:00:00.000Z`,
    exercises: [
      {
        id: randomUUID(),
        exerciseId: "Barbell_Bench_Press_-_Medium_Grip",
        position: 0,
        notes: "elbows tucked",
        supersetId: null,
        sets: sets.map(([weightKg, reps], position) => ({
          id: randomUUID(),
          position,
          type: "normal" as const,
          weightKg,
          reps,
          rpe: null,
          durationSeconds: null,
          distanceMeters: null,
        })),
      },
    ],
    ...overrides,
  });
}

describe("public profile settings", () => {
  it("keeps a new account private and without a handle", async () => {
    const me = await signUp("new@example.com");
    const { data } = await gql<{ me: Settings }>(me.headers, `{ me { handle isPublic } }`);
    expect(data?.me).toEqual({ handle: null, isPublic: false });
  });

  it("stores the handle in lowercase and publishes the profile", async () => {
    const me = await signUp("ola@example.com");
    const { data } = await save(me.headers, { handle: "  Ola_K ", isPublic: true });
    expect(data?.updatePublicProfile).toEqual({ handle: "ola_k", isPublic: true });
    expect(await stored(me.userId)).toEqual({ handle: "ola_k", isPublic: true });
  });

  it("rejects a handle that fails validation and saves nothing", async () => {
    const me = await signUp("picky@example.com");
    for (const handle of ["ab", "a".repeat(25), "ola kowalska", "-ola", "ola/../admin"]) {
      const { errors } = await save(me.headers, { handle, isPublic: false });
      expect(errors?.[0]?.extensions?.code, handle).toBe("BAD_USER_INPUT");
    }
    expect(await stored(me.userId)).toEqual({ handle: null, isPublic: false });
  });

  it("refuses to publish a profile without a handle", async () => {
    const me = await signUp("nameless@example.com");
    const { errors } = await save(me.headers, { handle: null, isPublic: true });
    expect(errors?.[0]).toMatchObject({
      message: "Choose a handle before making the profile public.",
      extensions: { code: "BAD_USER_INPUT" },
    });
    expect(await stored(me.userId)).toEqual({ handle: null, isPublic: false });
  });

  it("gives a handle to one account only, whatever the case", async () => {
    const first = await signUp("first@example.com");
    const second = await signUp("second@example.com");
    await save(first.headers, { handle: "ola", isPublic: false });

    const { errors } = await save(second.headers, { handle: "OLA", isPublic: true });
    expect(errors?.[0]).toMatchObject({
      message: "That handle is taken.",
      extensions: { code: "CONFLICT" },
    });
    expect(await stored(second.userId)).toEqual({ handle: null, isPublic: false });

    // Saving your own handle again is not a conflict.
    const again = await save(first.headers, { handle: "ola", isPublic: true });
    expect(again.data?.updatePublicProfile).toEqual({ handle: "ola", isPublic: true });
  });

  it("frees a handle when its owner gives it up", async () => {
    const first = await signUp("leaver@example.com");
    const second = await signUp("taker@example.com");
    await save(first.headers, { handle: "ola", isPublic: true });
    await save(first.headers, { handle: null, isPublic: false });

    const { data } = await save(second.headers, { handle: "ola", isPublic: true });
    expect(data?.updatePublicProfile).toEqual({ handle: "ola", isPublic: true });
  });

  it("shows other people a handle only once the profile is public", async () => {
    const me = await signUp("shy@example.com");
    const viewer = await signUp("viewer@example.com");
    const theirs = () =>
      gql<{ user: Settings }>(viewer.headers, `query ($id: ID!) { user(id: $id) { handle } }`, {
        id: me.userId,
      });

    await save(me.headers, { handle: "shy", isPublic: false });
    expect((await theirs()).data?.user.handle).toBeNull();

    await save(me.headers, { handle: "shy", isPublic: true });
    expect((await theirs()).data?.user.handle).toBe("shy");
  });

  it("cannot be set through the auth endpoints", async () => {
    const me = await signUp("honest@example.com");
    const json = { "Content-Type": "application/json" };
    await app.request("/api/auth/update-user", {
      method: "POST",
      headers: me.headers,
      body: JSON.stringify({ name: "Renamed", handle: "sneaky", isPublic: true }),
    });
    await app.request("/api/auth/sign-up/email", {
      method: "POST",
      headers: json,
      body: JSON.stringify({
        email: "sneaky@example.com",
        password: "correct-horse-battery",
        name: "Sneaky",
        handle: "sneaky",
        isPublic: true,
      }),
    });

    const rows = await db.select({ handle: user.handle, isPublic: user.isPublic }).from(user);
    expect(rows.length).toBeGreaterThanOrEqual(1);
    expect(rows.every((row) => row.handle === null && !row.isPublic)).toBe(true);
    expect((await app.request("/public/users/sneaky")).status).toBe(404);
  });
});

describe("public pages", () => {
  it("answer 404 for a private user, with or without a handle", async () => {
    const me = await signUp("private@example.com");
    const mine = bench(10, [[80, 8]]);
    await push(me.headers, [mine]);
    expect((await app.request(`/public/workouts/${mine.id}`)).status).toBe(404);

    await save(me.headers, { handle: "hidden", isPublic: false });
    expect((await app.request("/public/users/hidden")).status).toBe(404);
    expect((await app.request(`/public/workouts/${mine.id}`)).status).toBe(404);
  });

  it("show a public profile to anyone, without a session", async () => {
    const me = await signUp("ola@example.com", "Ola Kowalska");
    const other = await signUp("other@example.com", "Somebody Else");
    const deleted = bench(12, [[200, 1]], { deletedAt: "2026-10-12T12:00:00.000Z" });
    await push(me.headers, [
      bench(10, [
        [80, 8],
        [80, 6],
      ]),
      bench(14, [[85, 8]], { notes: "left shoulder felt off" }),
      deleted,
    ]);
    await push(other.headers, [bench(15, [[300, 1]])]);
    await app.request("/sync/push", {
      method: "POST",
      headers: me.headers,
      body: JSON.stringify({
        changes: [
          {
            changeId: randomUUID(),
            entity: "profile",
            data: {
              firstName: "Ola",
              lastName: "Kowalska",
              bio: "Powerlifting, 63 kg class.",
              updatedAt: "2026-10-14T12:00:00.000Z",
            },
          },
        ],
      }),
    });
    await save(me.headers, { handle: "ola", isPublic: true });

    const response = await app.request("/public/users/ola");
    expect(response.status).toBe(200);
    const body = await response.text();
    const profile = publicProfileSchema.parse(JSON.parse(body));

    expect(profile).toMatchObject({
      handle: "ola",
      name: "Ola Kowalska",
      bio: "Powerlifting, 63 kg class.",
      totals: {
        workouts: 2,
        sets: 3,
        volumeKg: 80 * 8 + 80 * 6 + 85 * 8,
        durationSeconds: 7200,
        firstWorkoutAt: "2026-10-10T10:00:00.000Z",
      },
    });
    expect(profile.recentWorkouts.map((w) => w.title)).toEqual(["Bench 14", "Bench 10"]);
    expect(profile.recentWorkouts[0]).toMatchObject({
      volumeKg: 680,
      setCount: 1,
      durationSeconds: 3600,
      exerciseNames: ["Barbell Bench Press - Medium Grip"],
    });
    // 85 kg for 8 is the best estimated 1RM; the deleted 200 kg single does not count.
    expect(profile.bestLifts).toEqual([
      expect.objectContaining({
        name: "Barbell Bench Press - Medium Grip",
        weightKg: 85,
        reps: 8,
        oneRepMaxKg: 105.5,
        achievedAt: "2026-10-14T10:00:00.000Z",
      }),
    ]);
    for (const secret of ["ola@example.com", me.userId, "left shoulder", "elbows tucked"]) {
      expect(body).not.toContain(secret);
    }
  });

  it("find a profile whatever the case of the handle in the URL", async () => {
    const me = await signUp("case@example.com");
    await save(me.headers, { handle: "kuba", isPublic: true });
    expect((await app.request("/public/users/KUBA")).status).toBe(200);
  });

  it("list the training days of the last 26 weeks in UTC", async () => {
    const me = await signUp("days@example.com");
    const at = (daysAgo: number, hour: number) => {
      const start = new Date();
      start.setUTCDate(start.getUTCDate() - daysAgo);
      start.setUTCHours(hour, 0, 0, 0);
      return {
        startedAt: start.toISOString(),
        endedAt: new Date(start.getTime() + 30 * 60_000).toISOString(),
      };
    };
    await push(me.headers, [
      workout(at(1, 6)),
      workout(at(1, 18)),
      workout(at(3, 12)),
      workout(at(400, 12)),
    ]);
    await save(me.headers, { handle: "days", isPublic: true });

    const profile = publicProfileSchema.parse(
      await (await app.request("/public/users/days")).json(),
    );
    const day = (daysAgo: number) => at(daysAgo, 12).startedAt.slice(0, 10);

    expect(profile.totals.workouts).toBe(4);
    expect(profile.heatmap.days).toEqual([
      { date: day(3), workouts: 1 },
      { date: day(1), workouts: 2 },
    ]);
    expect(profile.heatmap.to).toBe(day(0));
  });

  it("start the heatmap on the Monday 25 weeks before the current week", () => {
    const { from, to } = heatmapRange(new Date("2026-12-23T21:30:00.000Z"));
    expect(from.toISOString()).toBe("2026-06-29T00:00:00.000Z");
    expect(to.toISOString()).toBe("2026-12-23T00:00:00.000Z");
    // A Sunday still belongs to the week that started six days earlier.
    expect(heatmapRange(new Date("2026-12-27T03:00:00.000Z")).from.toISOString()).toBe(
      "2026-06-29T00:00:00.000Z",
    );
  });

  it("show a public workout with its sets and the records it set", async () => {
    const me = await signUp("records@example.com", "Kuba Nowak");
    const first = bench(10, [
      [80, 8],
      [90, 5],
    ]);
    const heavier = bench(12, [[95, 5]], { notes: "felt strong" });
    const same = bench(14, [[95, 5]]);
    await push(me.headers, [first, heavier, same]);
    await save(me.headers, { handle: "kuba", isPublic: true });

    const get = async (id: string) => {
      const response = await app.request(`/public/workouts/${id}`);
      expect(response.status).toBe(200);
      const body = await response.text();
      return { body, workout: publicWorkoutSchema.parse(JSON.parse(body)) };
    };

    const second = await get(heavier.id);
    expect(second.workout).toMatchObject({
      title: "Bench 12",
      startedAt: "2026-10-12T10:00:00.000Z",
      durationSeconds: 3600,
      volumeKg: 475,
      setCount: 1,
      athlete: { handle: "kuba", name: "Kuba Nowak" },
      exercises: [
        {
          name: "Barbell Bench Press - Medium Grip",
          sets: [{ type: "normal", weightKg: 95, reps: 5 }],
        },
      ],
    });
    // 95 x 5 beats the weight and the 1RM of the first day, but not its 80 x 8 set volume.
    expect(second.workout.records.map((r) => [r.kind, r.value])).toEqual([
      ["weight", 95],
      ["one_rep_max", 106.9],
    ]);
    expect(second.workout.records[0]!.setId).toBe(second.workout.exercises[0]!.sets[0]!.id);
    for (const secret of ["records@example.com", me.userId, "felt strong", "elbows tucked"]) {
      expect(second.body).not.toContain(secret);
    }

    // The first time counts for every kind, a tie for none.
    expect((await get(first.id)).workout.records.map((r) => r.kind)).toEqual([
      "weight",
      "one_rep_max",
      "set_volume",
    ]);
    expect((await get(same.id)).workout.records).toEqual([]);
  });

  it("hide a workout once it is deleted or its owner goes private", async () => {
    const me = await signUp("gone@example.com");
    const kept = bench(10, [[80, 8]]);
    const removed = bench(12, [[80, 8]]);
    await push(me.headers, [kept, removed]);
    await save(me.headers, { handle: "gone", isPublic: true });
    expect((await app.request(`/public/workouts/${removed.id}`)).status).toBe(200);

    await push(me.headers, [
      { ...removed, updatedAt: "2026-10-20T00:00:00.000Z", deletedAt: "2026-10-20T00:00:00.000Z" },
    ]);
    expect((await app.request(`/public/workouts/${removed.id}`)).status).toBe(404);
    expect((await app.request(`/public/workouts/${kept.id}`)).status).toBe(200);

    await save(me.headers, { handle: "gone", isPublic: false });
    expect((await app.request(`/public/workouts/${kept.id}`)).status).toBe(404);
    expect((await app.request("/public/users/gone")).status).toBe(404);
  });

  it("answer 404, not an error, for malformed handles and ids", async () => {
    for (const path of [
      "/public/users/a",
      "/public/users/not%20a%20handle",
      "/public/users/nobody",
      "/public/workouts/not-a-uuid",
      `/public/workouts/${randomUUID()}`,
    ]) {
      const response = await app.request(path);
      expect(response.status, path).toBe(404);
      expect(await response.json()).toEqual({ error: "Not found" });
    }
  });
});
