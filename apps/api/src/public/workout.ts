import { totalVolume, workingSetCount, type PublicWorkout } from "@griplog/core";
import { and, asc, eq, isNull } from "drizzle-orm";

import type { Database } from "../db/client";
import { sets, user, workoutExercises, workouts } from "../db/schema";
import { exerciseNames } from "../training/history";
import { recordsInWorkout } from "../training/records";
import { durationSeconds } from "./profile";

/** null unless the workout exists and its owner made their profile public. */
export async function publicWorkout(db: Database, id: string): Promise<PublicWorkout | null> {
  const [row] = await db
    .select({ workout: workouts, athleteName: user.name, athleteHandle: user.handle })
    .from(workouts)
    .innerJoin(user, eq(user.id, workouts.userId))
    .where(and(eq(workouts.id, id), isNull(workouts.deletedAt), eq(user.isPublic, true)));
  if (!row?.athleteHandle) return null;
  const { workout } = row;

  const exercises = await db.query.workoutExercises.findMany({
    where: eq(workoutExercises.workoutId, workout.id),
    orderBy: asc(workoutExercises.position),
    with: { sets: { orderBy: asc(sets.position) } },
  });
  const names = await exerciseNames(
    db,
    workout.userId,
    exercises.map((exercise) => exercise.exerciseId),
  );
  const nameOf = (exerciseId: string) => names.get(exerciseId) ?? "Exercise";
  const allSets = exercises.flatMap((exercise) => exercise.sets);
  const records = await recordsInWorkout(db, workout);

  return {
    id: workout.id,
    title: workout.title,
    startedAt: workout.startedAt.toISOString(),
    durationSeconds: durationSeconds(workout),
    volumeKg: totalVolume(allSets),
    setCount: workingSetCount(allSets),
    athlete: { handle: row.athleteHandle, name: row.athleteName },
    // Fields are listed one by one, so a new column never becomes public by accident.
    exercises: exercises.map((exercise) => ({
      id: exercise.id,
      exerciseId: exercise.exerciseId,
      name: nameOf(exercise.exerciseId),
      sets: exercise.sets.map((set) => ({
        id: set.id,
        type: set.type,
        weightKg: set.weightKg,
        reps: set.reps,
        rpe: set.rpe,
        durationSeconds: set.durationSeconds,
        distanceMeters: set.distanceMeters,
      })),
    })),
    records: records.map((record) => ({ ...record, exerciseName: nameOf(record.exerciseId) })),
  };
}
