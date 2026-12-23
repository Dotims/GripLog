import { totalVolume, workingSetCount, type PublicProfile } from "@griplog/core";
import { and, asc, count, desc, eq, gte, isNull, min, ne, sql } from "drizzle-orm";

import type { Database } from "../db/client";
import { profiles, sets, user, workoutExercises, workouts } from "../db/schema";
import { exerciseNames } from "../training/history";
import { bestLifts } from "../training/records";

const HEATMAP_WEEKS = 26;
const RECENT_WORKOUTS = 6;
const BEST_LIFTS = 6;
const DAY_MS = 24 * 60 * 60 * 1000;

const utcDay = (date: Date) => date.toISOString().slice(0, 10);

/** The last `weeks` whole weeks in UTC: from a Monday up to today. */
export function heatmapRange(now: Date, weeks = HEATMAP_WEEKS): { from: Date; to: Date } {
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const monday = new Date(today.getTime() - ((today.getUTCDay() + 6) % 7) * DAY_MS);
  return { from: new Date(monday.getTime() - (weeks - 1) * 7 * DAY_MS), to: today };
}

/** null unless the handle belongs to a user who made their profile public. */
export async function publicProfile(
  db: Database,
  handle: string,
  now: Date = new Date(),
): Promise<PublicProfile | null> {
  const [owner] = await db
    .select({ id: user.id, name: user.name, handle: user.handle, bio: profiles.bio })
    .from(user)
    .leftJoin(profiles, eq(profiles.userId, user.id))
    .where(and(eq(user.handle, handle), eq(user.isPublic, true)));
  if (!owner?.handle) return null;

  const mine = and(eq(workouts.userId, owner.id), isNull(workouts.deletedAt));
  const { from, to } = heatmapRange(now);
  const dayOf = sql<string>`to_char(${workouts.startedAt} at time zone 'UTC', 'YYYY-MM-DD')`;

  const [workoutTotals] = await db
    .select({
      workouts: count(),
      firstWorkoutAt: min(workouts.startedAt),
      durationSeconds: sql`coalesce(sum(greatest(extract(epoch from ${workouts.endedAt} - ${workouts.startedAt}), 0)), 0)`,
    })
    .from(workouts)
    .where(mine);
  const [setTotals] = await db
    .select({
      sets: count(),
      volumeKg: sql`coalesce(sum(${sets.weightKg} * ${sets.reps}), 0)`,
    })
    .from(sets)
    .innerJoin(workoutExercises, eq(workoutExercises.id, sets.workoutExerciseId))
    .innerJoin(workouts, eq(workouts.id, workoutExercises.workoutId))
    .where(and(mine, ne(sets.type, "warmup")));
  const days = await db
    .select({ date: dayOf, workouts: count() })
    .from(workouts)
    .where(and(mine, gte(workouts.startedAt, from)))
    .groupBy(dayOf)
    .orderBy(dayOf);
  const recent = await db.query.workouts.findMany({
    where: mine,
    orderBy: [desc(workouts.startedAt), desc(workouts.id)],
    limit: RECENT_WORKOUTS,
    with: {
      exercises: {
        orderBy: asc(workoutExercises.position),
        with: { sets: { orderBy: asc(sets.position) } },
      },
    },
  });
  const lifts = await bestLifts(db, owner.id, BEST_LIFTS);
  const names = await exerciseNames(db, owner.id, [
    ...recent.flatMap((workout) => workout.exercises.map((exercise) => exercise.exerciseId)),
    ...lifts.map((lift) => lift.exerciseId),
  ]);
  const nameOf = (exerciseId: string) => names.get(exerciseId) ?? "Exercise";

  return {
    handle: owner.handle,
    name: owner.name,
    bio: owner.bio?.trim() || null,
    totals: {
      workouts: workoutTotals?.workouts ?? 0,
      sets: setTotals?.sets ?? 0,
      volumeKg: Number(setTotals?.volumeKg ?? 0),
      durationSeconds: Math.round(Number(workoutTotals?.durationSeconds ?? 0)),
      firstWorkoutAt: workoutTotals?.firstWorkoutAt?.toISOString() ?? null,
    },
    heatmap: { from: utcDay(from), to: utcDay(to), days },
    recentWorkouts: recent.map((workout) => {
      const allSets = workout.exercises.flatMap((exercise) => exercise.sets);
      return {
        id: workout.id,
        title: workout.title,
        startedAt: workout.startedAt.toISOString(),
        durationSeconds: durationSeconds(workout),
        volumeKg: totalVolume(allSets),
        setCount: workingSetCount(allSets),
        exerciseNames: workout.exercises.map((exercise) => nameOf(exercise.exerciseId)),
      };
    }),
    bestLifts: lifts.map((lift) => ({
      exerciseId: lift.exerciseId,
      name: nameOf(lift.exerciseId),
      weightKg: lift.weightKg,
      reps: lift.reps,
      oneRepMaxKg: lift.oneRepMaxKg,
      achievedAt: lift.achievedAt.toISOString(),
      workoutId: lift.workoutId,
    })),
  };
}

export function durationSeconds(workout: { startedAt: Date; endedAt: Date }): number {
  return Math.max(0, Math.round((workout.endedAt.getTime() - workout.startedAt.getTime()) / 1000));
}
