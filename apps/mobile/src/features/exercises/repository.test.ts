import type { CatalogueExercise } from "@griplog/catalogue";
import { eq } from "drizzle-orm";

import { exercises } from "@/db/schema";
import type { Db } from "@/db/types";
import { deleteWorkout, saveWorkout } from "@/features/workouts/repository";
import { createTestDb } from "@/test/test-db";
import { insertExercise, workoutInput } from "@/test/factories";

import { exerciseTrendQuery, seedCatalogue } from "./repository";

const entry = (id: string, name: string): CatalogueExercise => ({
  id,
  name,
  trackingType: "weight_reps",
  category: "strength",
  equipment: "barbell",
  level: "beginner",
  primaryMuscles: ["chest"],
  secondaryMuscles: ["triceps"],
  instructions: ["Lie down.", "Press."],
  images: [`${id}/0.jpg`],
});

// More rows than one statement holds, so the batching is exercised.
const CATALOGUE = Array.from({ length: 150 }, (_, i) => entry(`lift-${i}`, `Lift ${i}`));

let db: Db;

beforeEach(async () => {
  db = await createTestDb();
});

const stored = (id: string) => db.select().from(exercises).where(eq(exercises.id, id)).get();

describe("seedCatalogue", () => {
  it("writes every exercise with its lists intact", () => {
    expect(seedCatalogue(db, CATALOGUE, "v1")).toBe(true);

    expect(db.select().from(exercises).all()).toHaveLength(150);
    expect(stored("lift-149")).toMatchObject({
      name: "Lift 149",
      isCustom: false,
      primaryMuscles: ["chest"],
      instructions: ["Lie down.", "Press."],
    });
  });

  it("does nothing when the version is already seeded", () => {
    seedCatalogue(db, CATALOGUE, "v1");

    expect(seedCatalogue(db, [entry("lift-0", "Renamed")], "v1")).toBe(false);
    expect(stored("lift-0")?.name).toBe("Lift 0");
  });

  it("updates the bundled exercises on a new version and leaves custom ones alone", () => {
    seedCatalogue(db, CATALOGUE, "v1");
    insertExercise(db, "my-own", "My own lift");
    const before = stored("lift-0")!;

    const next = [{ ...entry("lift-0", "Lift zero"), primaryMuscles: ["chest", "shoulders"] }];
    expect(seedCatalogue(db, next, "v2")).toBe(true);

    expect(stored("lift-0")).toMatchObject({
      name: "Lift zero",
      primaryMuscles: ["chest", "shoulders"],
      createdAt: before.createdAt,
    });
    expect(stored("lift-1")?.name).toBe("Lift 1");
    expect(stored("my-own")?.name).toBe("My own lift");
  });
});

describe("exerciseTrendQuery", () => {
  const day = (n: number) => `2026-10-0${n}T10:00:00.000Z`;
  const weights = (sessions: number) =>
    exerciseTrendQuery(db, sessions)
      .all()
      .map((row) => [row.exerciseId, row.weightKg]);

  beforeEach(() => {
    insertExercise(db, "bench");
    insertExercise(db, "squat");
  });

  it("returns the sets of the latest sessions of each exercise, oldest first", () => {
    saveWorkout(db, workoutInput(day(1), [{ exerciseId: "bench", sets: [[60, 5]] }]));
    saveWorkout(
      db,
      workoutInput(day(3), [
        { exerciseId: "bench", sets: [[70, 5]] },
        { exerciseId: "squat", sets: [[100, 5]] },
      ]),
    );
    saveWorkout(
      db,
      workoutInput(day(2), [
        {
          exerciseId: "bench",
          sets: [
            [65, 5],
            [62.5, 8],
          ],
        },
      ]),
    );

    expect(weights(2)).toEqual([
      ["bench", 65],
      ["bench", 62.5],
      ["bench", 70],
      ["squat", 100],
    ]);
    expect(weights(1)).toEqual([
      ["bench", 70],
      ["squat", 100],
    ]);
  });

  it("carries the tracking type and skips deleted workouts", () => {
    const gone = workoutInput(day(2), [{ exerciseId: "bench", sets: [[200, 1]] }]);
    saveWorkout(db, workoutInput(day(1), [{ exerciseId: "bench", sets: [[60, 5]] }]));
    saveWorkout(db, gone);
    deleteWorkout(db, gone.id);

    expect(exerciseTrendQuery(db, 12).all()).toEqual([
      expect.objectContaining({ exerciseId: "bench", trackingType: "weight_reps", weightKg: 60 }),
    ]);
  });
});
