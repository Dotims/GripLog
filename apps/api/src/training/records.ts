import {
  estimateOneRepMax,
  findNewRecords,
  isWorkingSet,
  mergeBests,
  type ExerciseBests,
  type RecordKind,
} from "@griplog/core";
import { and, asc, eq, gt, inArray, isNull, lte } from "drizzle-orm";

import type { Database } from "../db/client";
import { sets, workoutExercises, workouts } from "../db/schema";

export type WorkoutRecord = { exerciseId: string; kind: RecordKind; value: number; setId: string };

export type BestLift = {
  exerciseId: string;
  weightKg: number;
  reps: number;
  oneRepMaxKg: number;
  achievedAt: Date;
  workoutId: string;
};

/** Bests a workout beat against everything logged before it, the way the phone rebuilds them. */
export async function recordsInWorkout(
  db: Database,
  workout: { id: string; userId: string; startedAt: Date },
): Promise<WorkoutRecord[]> {
  const exerciseIds = db
    .select({ id: workoutExercises.exerciseId })
    .from(workoutExercises)
    .where(eq(workoutExercises.workoutId, workout.id));
  const rows = await db
    .select({
      exerciseId: workoutExercises.exerciseId,
      workoutId: workouts.id,
      setId: sets.id,
      type: sets.type,
      weightKg: sets.weightKg,
      reps: sets.reps,
    })
    .from(sets)
    .innerJoin(workoutExercises, eq(workoutExercises.id, sets.workoutExerciseId))
    .innerJoin(workouts, eq(workouts.id, workoutExercises.workoutId))
    .where(
      and(
        eq(workouts.userId, workout.userId),
        isNull(workouts.deletedAt),
        lte(workouts.startedAt, workout.startedAt),
        inArray(workoutExercises.exerciseId, exerciseIds),
      ),
    )
    .orderBy(
      asc(workouts.startedAt),
      asc(workouts.id),
      asc(workoutExercises.position),
      asc(sets.position),
    );

  // One group per exercise per workout; Map keeps insertion order, oldest first.
  const groups = new Map<string, typeof rows>();
  for (const row of rows) {
    const key = `${row.workoutId}:${row.exerciseId}`;
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }

  const bests = new Map<string, ExerciseBests>();
  const records: WorkoutRecord[] = [];
  for (const group of groups.values()) {
    const { exerciseId, workoutId } = group[0]!;
    const previous = bests.get(exerciseId) ?? {};
    const found = findNewRecords(previous, group);
    if (workoutId === workout.id) {
      for (const record of found) {
        records.push({
          exerciseId,
          kind: record.kind,
          value: record.value,
          setId: group[record.setIndex]!.setId,
        });
      }
    }
    bests.set(exerciseId, mergeBests(previous, found));
  }
  return records;
}

/** The set with the best estimated 1RM of each weighted exercise, strongest first. */
export async function bestLifts(db: Database, userId: string, limit: number): Promise<BestLift[]> {
  const rows = await db
    .select({
      exerciseId: workoutExercises.exerciseId,
      workoutId: workouts.id,
      startedAt: workouts.startedAt,
      type: sets.type,
      weightKg: sets.weightKg,
      reps: sets.reps,
    })
    .from(sets)
    .innerJoin(workoutExercises, eq(workoutExercises.id, sets.workoutExerciseId))
    .innerJoin(workouts, eq(workouts.id, workoutExercises.workoutId))
    .where(
      and(
        eq(workouts.userId, userId),
        isNull(workouts.deletedAt),
        gt(sets.weightKg, 0),
        gt(sets.reps, 0),
      ),
    )
    .orderBy(asc(workouts.startedAt), asc(workouts.id));

  const best = new Map<string, BestLift>();
  for (const row of rows) {
    if (!isWorkingSet(row)) continue;
    const oneRepMaxKg = estimateOneRepMax(row.weightKg, row.reps);
    if (oneRepMaxKg === null || row.weightKg === null || row.reps === null) continue;
    const current = best.get(row.exerciseId);
    // Strictly greater, so the first time a best was reached keeps the date.
    if (current && current.oneRepMaxKg >= oneRepMaxKg) continue;
    best.set(row.exerciseId, {
      exerciseId: row.exerciseId,
      weightKg: row.weightKg,
      reps: row.reps,
      oneRepMaxKg,
      achievedAt: row.startedAt,
      workoutId: row.workoutId,
    });
  }
  return [...best.values()].sort((a, b) => b.oneRepMaxKg - a.oneRepMaxKg).slice(0, limit);
}
