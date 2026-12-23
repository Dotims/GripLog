import { catalogue } from "@griplog/catalogue";
import { demoHistory } from "@griplog/core";
import { count, eq } from "drizzle-orm";

import { personalRecords, profile, routines, sets, syncOutbox, workouts } from "@/db/schema";
import type { Db } from "@/db/types";
import { ensureProfile } from "@/features/profile/repository";
import { insertExercise } from "@/test/factories";
import { createTestDb } from "@/test/test-db";

import { seedDemo } from "./seed-demo";

const NOW = new Date(2026, 11, 23, 21, 0, 0);
// Ten weeks exercise every path; the full year only makes the suite slow.
const WEEKS = 10;
const history = demoHistory(NOW, WEEKS);
const exerciseIds = new Set(
  history.routines.flatMap((routine) => routine.exercises.map((exercise) => exercise.exerciseId)),
);

let db: Db;

beforeEach(async () => {
  db = await createTestDb();
  ensureProfile(db);
  for (const id of exerciseIds) insertExercise(db, id);
});

const rows = (table: typeof workouts | typeof sets | typeof routines | typeof personalRecords) =>
  db.select({ value: count() }).from(table).get()!.value;

describe("seedDemo", () => {
  it("only uses exercises the catalogue has", () => {
    const known = new Set(catalogue.map((exercise) => exercise.id));

    expect([...exerciseIds].filter((id) => !known.has(id))).toEqual([]);
  });

  it("uses the ids of the history, the ones the server's demo account has too", () => {
    seedDemo(db, NOW, WEEKS);

    const stored = db.select({ id: workouts.id }).from(workouts).all();
    expect(stored.map((row) => row.id).sort()).toEqual(
      history.workouts.map((workout) => workout.id).sort(),
    );
    expect(
      db
        .select({ id: routines.id })
        .from(routines)
        .all()
        .map((row) => row.id)
        .sort(),
    ).toEqual(history.routines.map((routine) => routine.id).sort());
  });

  it("writes the whole history with its records and nothing to sync", () => {
    expect(seedDemo(db, NOW, WEEKS)).toBe(true);

    expect(rows(workouts)).toBe(history.workouts.length);
    expect(rows(routines)).toBe(4);
    expect(rows(sets)).toBe(
      history.workouts.reduce(
        (sum, workout) => sum + workout.exercises.reduce((s, e) => s + e.sets.length, 0),
        0,
      ),
    );
    expect(rows(personalRecords)).toBeGreaterThan(20);
    expect(db.select().from(syncOutbox).all()).toEqual([]);
    expect(db.select().from(profile).get()).toMatchObject({
      firstName: "Alex",
      weeklyGoal: 4,
      goalWeightKg: 100,
    });
  });

  it("links every workout to the routine it came from", () => {
    seedDemo(db, NOW, WEEKS);

    const linked = db
      .select({ value: count() })
      .from(workouts)
      .leftJoin(routines, eq(routines.id, workouts.routineId))
      .where(eq(routines.name, workouts.title))
      .get()!.value;
    expect(linked).toBe(rows(workouts));
  });

  it("never seeds twice, even after the visitor deletes everything", () => {
    seedDemo(db, NOW, WEEKS);
    db.delete(workouts).run();

    expect(seedDemo(db, NOW, WEEKS)).toBe(false);
    expect(rows(workouts)).toBe(0);
  });
});
