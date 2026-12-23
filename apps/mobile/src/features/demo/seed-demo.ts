import { demoHistory } from "@griplog/core";
import { eq } from "drizzle-orm";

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
    // The ids come with the history and match the server's demo account, so a sync merges the two.
    history.routines.forEach((routine, position) => {
      writeRoutineRows(
        tx,
        {
          id: routine.id,
          name: routine.name,
          notes: routine.notes,
          exercises: routine.exercises.map((exercise) => ({
            ...exercise,
            notes: null,
            sets: exercise.sets.map((set) => ({ ...set, weightKg: null, distanceMeters: null })),
          })),
        },
        { updatedAt: timestamp, deletedAt: null, position },
      );
    });

    const exerciseIds = new Set<string>();
    insertWorkoutRows(
      tx,
      history.workouts.map((workout) => {
        for (const exercise of workout.exercises) exerciseIds.add(exercise.exerciseId);
        return {
          id: workout.id,
          title: workout.title,
          notes: workout.notes,
          startedAt: workout.startedAt,
          endedAt: workout.endedAt,
          routineId: workout.routineId,
          source: "app" as const,
          exercises: workout.exercises,
        };
      }),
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
