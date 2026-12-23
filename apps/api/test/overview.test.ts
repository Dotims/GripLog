import { randomUUID } from "node:crypto";

import type { SyncWorkout } from "@griplog/core";
import { describe, expect, it } from "vitest";

import { streakWeeks, trainingOverview } from "../src/training/overview";
import { change, setupTestApp, workout } from "./helpers";

const { app, db, signUp } = setupTestApp();

type Headers = Record<string, string>;

// A Wednesday; its week starts on Monday 19 October 2026.
const NOW = new Date("2026-10-21T12:00:00.000Z");

/** One exercise on a day of October 2026, `sets` as [weight, reps, type]. */
function session(
  day: number,
  minutes: number,
  sets: [number, number, "normal" | "warmup"][],
  exerciseId = "Barbell_Bench_Press_-_Medium_Grip",
): SyncWorkout {
  const startedAt = new Date(Date.UTC(2026, 9, day, 10));
  return workout({
    startedAt: startedAt.toISOString(),
    endedAt: new Date(startedAt.getTime() + minutes * 60_000).toISOString(),
    exercises: [
      {
        id: randomUUID(),
        exerciseId,
        position: 0,
        notes: null,
        supersetId: null,
        sets: sets.map(([weightKg, reps, type], position) => ({
          id: randomUUID(),
          position,
          type,
          weightKg,
          reps,
          rpe: null,
          durationSeconds: null,
          distanceMeters: null,
        })),
      },
    ],
  });
}

async function push(headers: Headers, workouts: SyncWorkout[]) {
  const response = await app.request("/sync/push", {
    method: "POST",
    headers,
    body: JSON.stringify({ changes: workouts.map((item) => change(item)) }),
  });
  expect(response.status).toBe(200);
}

describe("streakWeeks", () => {
  const monday = new Date("2026-10-19T00:00:00.000Z");

  it("counts back from this week while every week has a workout", () => {
    expect(streakWeeks(new Set(["2026-10-19", "2026-10-12", "2026-10-05"]), monday)).toBe(3);
  });

  it("does not break on a week that has only begun", () => {
    expect(streakWeeks(new Set(["2026-10-12", "2026-10-05"]), monday)).toBe(2);
  });

  it("is over once a whole week was missed", () => {
    expect(streakWeeks(new Set(["2026-10-05", "2026-09-28"]), monday)).toBe(0);
    expect(streakWeeks(new Set(["2026-10-19", "2026-10-05"]), monday)).toBe(1);
    expect(streakWeeks(new Set(), monday)).toBe(0);
  });
});

describe("training overview", () => {
  it("compares this week with the last one and leaves warm-ups out of the volume", async () => {
    const { userId, headers } = await signUp("ola@example.com");
    await push(headers, [
      // This week: Monday and Tuesday.
      session(19, 60, [
        [20, 10, "warmup"],
        [80, 5, "normal"],
      ]),
      session(20, 30, [[100, 5, "normal"]], "Barbell_Squat"),
      // Last week: Sunday, the last day that still belongs to it.
      session(18, 45, [[60, 10, "normal"]]),
      // Two weeks ago: counts for the streak and the heatmap, not for either week.
      session(7, 50, [[90, 3, "normal"]]),
    ]);

    const overview = await trainingOverview(db, userId, NOW);

    expect(overview.thisWeek).toEqual({ sessions: 2, volumeKg: 900, durationSeconds: 5400 });
    expect(overview.lastWeek).toEqual({ sessions: 1, volumeKg: 600, durationSeconds: 2700 });
    expect(overview.streakWeeks).toBe(3);
    expect(overview.heatmap.to).toBe("2026-10-21");
    expect(overview.heatmap.days).toEqual([
      { date: "2026-10-07", workouts: 1 },
      { date: "2026-10-18", workouts: 1 },
      { date: "2026-10-19", workouts: 1 },
      { date: "2026-10-20", workouts: 1 },
    ]);
    expect(overview.bestLifts.map((lift) => [lift.name, lift.weightKg, lift.reps])).toEqual([
      ["Barbell Squat", 100, 5],
      ["Barbell Bench Press - Medium Grip", 90, 3],
    ]);
  });

  it("is all zeros and empty lists for an account with no workouts", async () => {
    const { userId } = await signUp("new@example.com");

    const overview = await trainingOverview(db, userId, NOW);

    expect(overview.thisWeek).toEqual({ sessions: 0, volumeKg: 0, durationSeconds: 0 });
    expect(overview.lastWeek).toEqual({ sessions: 0, volumeKg: 0, durationSeconds: 0 });
    expect(overview.streakWeeks).toBe(0);
    expect(overview.heatmap.days).toEqual([]);
    expect(overview.bestLifts).toEqual([]);
  });

  it("answers the signed-in viewer over GraphQL, and only about their own training", async () => {
    const ola = await signUp("ola@example.com");
    const kuba = await signUp("kuba@example.com");
    // Dated today, so it falls in the week the server calls "this week".
    const today = new Date();
    const startedAt = new Date(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()),
    );
    await push(ola.headers, [
      workout({
        startedAt: startedAt.toISOString(),
        endedAt: new Date(startedAt.getTime() + 60_000).toISOString(),
      }),
    ]);

    const query = /* GraphQL */ `
      {
        overview {
          thisWeek {
            sessions
            volumeKg
            durationSeconds
          }
          lastWeek {
            sessions
          }
          streakWeeks
          heatmap {
            from
            to
            days {
              date
              workouts
            }
          }
          bestLifts {
            name
            weightKg
            reps
            oneRepMaxKg
            achievedAt
            workoutId
          }
        }
      }
    `;
    const ask = async (headers: Headers) => {
      const response = await app.request("/graphql", {
        method: "POST",
        headers,
        body: JSON.stringify({ query }),
      });
      return (await response.json()) as { data: { overview: Record<string, unknown> } };
    };

    const mine = (await ask(ola.headers)).data.overview;
    expect(mine.thisWeek).toEqual({ sessions: 1, volumeKg: 640, durationSeconds: 60 });
    expect(mine.streakWeeks).toBe(1);
    expect(mine.heatmap).toMatchObject({ days: [{ workouts: 1 }] });
    expect(mine.bestLifts).toMatchObject([{ name: "Barbell Bench Press - Medium Grip", reps: 8 }]);

    const theirs = (await ask(kuba.headers)).data.overview;
    expect(theirs.thisWeek).toEqual({ sessions: 0, volumeKg: 0, durationSeconds: 0 });
    expect(theirs.bestLifts).toEqual([]);

    const anonymous = await app.request("/graphql", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
    });
    expect(anonymous.status).toBe(401);
  });
});
