import { demoHistory } from "@griplog/core";
import { eq } from "drizzle-orm";

import { newId } from "@/db/ids";
import { keyValue, profile } from "@/db/schema";
import type { Db } from "@/db/types";
import { PROFILE_ID } from "@/features/profile/repository";
import { writeRoutineRows } from "@/features/routines/repository";
import { insertWorkoutRows, rebuildRecords } from "@/features/workouts/repository";

/** Set when the browser demo is built. Store builds start with an empty log. */
export const IS_DEMO_BUILD = process.env.EXPO_PUBLIC_DEMO === "1";

const SEEDED_KEY = "demo_seeded_at";

/** Fills a new database with a made-up year of training, once. Nothing is queued for sync. */
export function seedDemo(db: Db, now: Date = new Date(), weeks?: number): boolean {
  if (db.select().from(keyValue).where(eq(keyValue.key, SEEDED_KEY)).get()) return false;

  const history = demoHistory(now, weeks);
  const timestamp = now.toISOString();
  db.transaction((tx) => {
    const routineIds = new Map<string, string>();
    history.routines.forEach((routine, position) => {
      const id = newId();
      routineIds.set(routine.key, id);
      writeRoutineRows(
        tx,
        {
          id,
          name: routine.name,
          notes: routine.notes,
          exercises: routine.exercises.map((exercise) => ({
            id: newId(),
            exerciseId: exercise.exerciseId,
            restSeconds: exercise.restSeconds,
            notes: null,
            supersetId: exercise.supersetId,
            sets: exercise.sets.map((set) => ({
              id: newId(),
              weightKg: null,
              distanceMeters: null,
              ...set,
            })),
          })),
        },
        { updatedAt: timestamp, deletedAt: null, position },
      );
    });

    const exerciseIds = new Set<string>();
    insertWorkoutRows(
      tx,
      history.workouts.map((workout) => ({
        id: newId(),
        title: workout.title,
        notes: workout.notes,
        startedAt: workout.startedAt,
        endedAt: workout.endedAt,
        routineId: routineIds.get(workout.routineKey) ?? null,
        source: "app",
        exercises: workout.exercises.map((exercise) => {
          exerciseIds.add(exercise.exerciseId);
          return {
            id: newId(),
            exerciseId: exercise.exerciseId,
            notes: exercise.notes,
            supersetId: exercise.supersetId,
            sets: exercise.sets.map((set) => ({ id: newId(), ...set })),
          };
        }),
      })),
    );
    rebuildRecords(tx, [...exerciseIds]);

    const { firstName, lastName, bio, weeklyGoal, goal } = history.profile;
    tx.update(profile)
      .set({
        firstName,
        lastName,
        bio,
        weeklyGoal,
        goalExerciseId: goal.exerciseId,
        goalWeightKg: goal.weightKg,
        updatedAt: timestamp,
      })
      .where(eq(profile.id, PROFILE_ID))
      .run();
    tx.insert(keyValue).values({ key: SEEDED_KEY, value: timestamp }).run();
  });
  return true;
}
