import type { CatalogueExercise } from "@griplog/catalogue";
import type { SetType, TrackingType } from "@griplog/core";
import { and, asc, desc, eq, inArray, isNull, lte, sql } from "drizzle-orm";

import { insertMany } from "@/db/bulk";
import { newId, nowIso } from "@/db/ids";
import { exercises, keyValue, sets, workoutExercises, workouts } from "@/db/schema";
import type { Db } from "@/db/types";
import { enqueueChange } from "@/features/sync/outbox";

export type { CatalogueExercise } from "@griplog/catalogue";

const CATALOGUE_VERSION_KEY = "catalogue_version";

/** On a new catalogue version the bundled fields replace the stored ones; the rest of the row stays. */
const CATALOGUE_OVERWRITE = {
  name: sql`excluded.name`,
  trackingType: sql`excluded.tracking_type`,
  category: sql`excluded.category`,
  equipment: sql`excluded.equipment`,
  level: sql`excluded.level`,
  primaryMuscles: sql`excluded.primary_muscles`,
  secondaryMuscles: sql`excluded.secondary_muscles`,
  instructions: sql`excluded.instructions`,
  images: sql`excluded.images`,
  updatedAt: sql`excluded.updated_at`,
};

/** Seeds the bundled catalogue once per version, in one transaction. */
export function seedCatalogue(db: Db, catalogue: readonly CatalogueExercise[], version: string) {
  const current = db.select().from(keyValue).where(eq(keyValue.key, CATALOGUE_VERSION_KEY)).get();
  if (current?.value === version) return false;

  const timestamp = nowIso();
  const rows = catalogue.map((exercise) => ({
    ...exercise,
    isCustom: false,
    createdAt: timestamp,
    updatedAt: timestamp,
  }));
  db.transaction((tx) => {
    // Batches: 876 single inserts made the first launch slow, most of all in the browser.
    insertMany(tx, exercises, rows, (chunk) =>
      tx
        .insert(exercises)
        .values(chunk)
        .onConflictDoUpdate({ target: exercises.id, set: CATALOGUE_OVERWRITE })
        .run(),
    );
    tx.insert(keyValue)
      .values({ key: CATALOGUE_VERSION_KEY, value: version })
      .onConflictDoUpdate({ target: keyValue.key, set: { value: version } })
      .run();
  });
  return true;
}

export type CustomExerciseInput = {
  name: string;
  trackingType: TrackingType;
  equipment: string | null;
  primaryMuscle: string | null;
};

export function createCustomExercise(db: Db, input: CustomExerciseInput): string {
  const id = newId();
  const timestamp = nowIso();
  db.transaction((tx) => {
    tx.insert(exercises)
      .values({
        id,
        name: input.name.trim(),
        trackingType: input.trackingType,
        equipment: input.equipment,
        primaryMuscles: input.primaryMuscle ? [input.primaryMuscle] : [],
        isCustom: true,
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      .run();
    enqueueChange(tx, "exercise", id);
  });
  return id;
}

export function listExercisesQuery(db: Db) {
  return db
    .select({
      id: exercises.id,
      name: exercises.name,
      trackingType: exercises.trackingType,
      equipment: exercises.equipment,
      primaryMuscles: exercises.primaryMuscles,
      isCustom: exercises.isCustom,
    })
    .from(exercises)
    .where(isNull(exercises.deletedAt))
    .orderBy(asc(exercises.name));
}

export type ExerciseListItem = Awaited<ReturnType<typeof listExercisesQuery>>[number];

export function exerciseQuery(db: Db, id: string) {
  return db.select().from(exercises).where(eq(exercises.id, id)).limit(1);
}

export function exerciseUsageQuery(db: Db) {
  return db
    .select({ exerciseId: workoutExercises.exerciseId, uses: sql<number>`count(*)` })
    .from(workoutExercises)
    .innerJoin(workouts, eq(workouts.id, workoutExercises.workoutId))
    .where(isNull(workouts.deletedAt))
    .groupBy(workoutExercises.exerciseId);
}

/** Every set of one exercise, newest workout first. */
export function exerciseHistoryQuery(db: Db, exerciseId: string) {
  return db
    .select({
      workoutId: workouts.id,
      workoutTitle: workouts.title,
      startedAt: workouts.startedAt,
      setId: sets.id,
      type: sets.type,
      weightKg: sets.weightKg,
      reps: sets.reps,
      rpe: sets.rpe,
      durationSeconds: sets.durationSeconds,
      distanceMeters: sets.distanceMeters,
    })
    .from(sets)
    .innerJoin(workoutExercises, eq(workoutExercises.id, sets.workoutExerciseId))
    .innerJoin(workouts, eq(workouts.id, workoutExercises.workoutId))
    .where(and(eq(workoutExercises.exerciseId, exerciseId), isNull(workouts.deletedAt)))
    .orderBy(desc(workouts.startedAt), asc(workoutExercises.position), asc(sets.position));
}

export type ExerciseHistoryRow = Awaited<ReturnType<typeof exerciseHistoryQuery>>[number];

/** The sets of every exercise's latest sessions, oldest workout first: what the list's trend lines draw. */
export function exerciseTrendQuery(db: Db, sessions: number) {
  const recent = db
    .select({
      id: workoutExercises.id,
      exerciseId: workoutExercises.exerciseId,
      workoutId: workoutExercises.workoutId,
      startedAt: workouts.startedAt,
      // 1 is the newest workout with this exercise.
      recency:
        sql<number>`row_number() over (partition by ${workoutExercises.exerciseId} order by ${workouts.startedAt} desc)`.as(
          "recency",
        ),
    })
    .from(workoutExercises)
    .innerJoin(workouts, eq(workouts.id, workoutExercises.workoutId))
    .where(isNull(workouts.deletedAt))
    .as("recent");

  return db
    .select({
      exerciseId: recent.exerciseId,
      trackingType: exercises.trackingType,
      workoutId: recent.workoutId,
      type: sets.type,
      weightKg: sets.weightKg,
      reps: sets.reps,
      durationSeconds: sets.durationSeconds,
    })
    .from(recent)
    .innerJoin(sets, eq(sets.workoutExerciseId, recent.id))
    .innerJoin(exercises, eq(exercises.id, recent.exerciseId))
    .where(lte(recent.recency, sessions))
    .orderBy(asc(recent.startedAt), asc(sets.position));
}

export type PreviousSet = {
  type: SetType;
  weightKg: number | null;
  reps: number | null;
  durationSeconds: number | null;
};

/** Sets from the most recent workout with this exercise: Hevy's "previous" column. */
export function previousSets(db: Db, exerciseId: string): PreviousSet[] {
  const rows = exerciseHistoryQuery(db, exerciseId).all();
  const lastWorkoutId = rows[0]?.workoutId;
  return rows
    .filter((row) => row.workoutId === lastWorkoutId)
    .map(({ type, weightKg, reps, durationSeconds }) => ({
      type,
      weightKg,
      reps,
      durationSeconds,
    }));
}

export type ExerciseInfo = { exerciseId: string; name: string; trackingType: TrackingType };

export function exerciseInfoByIds(db: Db, ids: readonly string[]): Map<string, ExerciseInfo> {
  if (ids.length === 0) return new Map();
  const rows = db
    .select({ id: exercises.id, name: exercises.name, trackingType: exercises.trackingType })
    .from(exercises)
    .where(inArray(exercises.id, [...new Set(ids)]))
    .all();
  return new Map(
    rows.map((row) => [
      row.id,
      { exerciseId: row.id, name: row.name, trackingType: row.trackingType },
    ]),
  );
}
