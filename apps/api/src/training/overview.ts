import { and, count, eq, gte, isNull, ne, sql } from "drizzle-orm";

import type { Database } from "../db/client";
import { sets, workoutExercises, workouts } from "../db/schema";
import { heatmapRange } from "../public/profile";
import { exerciseNames } from "./history";
import { bestLifts, type BestLift } from "./records";

const BEST_LIFTS = 5;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export type WeekTotals = { sessions: number; volumeKg: number; durationSeconds: number };

export type TrainingOverview = {
  thisWeek: WeekTotals;
  lastWeek: WeekTotals;
  streakWeeks: number;
  /** Whole weeks, Monday first, ending with the current one; only days with a workout are listed. */
  heatmap: { from: string; to: string; days: { date: string; workouts: number }[] };
  bestLifts: (BestLift & { name: string })[];
};

const utcDay = (date: Date) => date.toISOString().slice(0, 10);

/** Weeks in a row with a workout. A week that has only begun does not break the run before it. */
export function streakWeeks(activeWeeks: ReadonlySet<string>, thisMonday: Date): number {
  let monday = activeWeeks.has(utcDay(thisMonday))
    ? thisMonday
    : new Date(thisMonday.getTime() - WEEK_MS);
  let streak = 0;
  while (activeWeeks.has(utcDay(monday))) {
    streak += 1;
    monday = new Date(monday.getTime() - WEEK_MS);
  }
  return streak;
}

/** What the signed-in home shows above the feed. Weeks and days are UTC, as on public profiles. */
export async function trainingOverview(
  db: Database,
  userId: string,
  now: Date = new Date(),
): Promise<TrainingOverview> {
  const mine = and(eq(workouts.userId, userId), isNull(workouts.deletedAt));
  const { from, to } = heatmapRange(now);
  const thisMonday = heatmapRange(now, 1).from;
  const lastMonday = new Date(thisMonday.getTime() - WEEK_MS);
  const startedUtc = sql`${workouts.startedAt} at time zone 'UTC'`;
  const dayOf = sql<string>`to_char(${startedUtc}, 'YYYY-MM-DD')`;
  // Postgres weeks start on Monday, like the heatmap.
  const weekOf = sql<string>`to_char(date_trunc('week', ${startedUtc}), 'YYYY-MM-DD')`;
  const sinceLastMonday = and(mine, gte(workouts.startedAt, lastMonday));

  const days = await db
    .select({ date: dayOf, workouts: count() })
    .from(workouts)
    .where(and(mine, gte(workouts.startedAt, from)))
    .groupBy(dayOf)
    .orderBy(dayOf);
  const weeks = await db.selectDistinct({ week: weekOf }).from(workouts).where(mine);
  const sessions = await db
    .select({
      week: weekOf,
      sessions: count(),
      durationSeconds: sql`coalesce(sum(greatest(extract(epoch from ${workouts.endedAt} - ${workouts.startedAt}), 0)), 0)`,
    })
    .from(workouts)
    .where(sinceLastMonday)
    .groupBy(weekOf);
  const volume = await db
    .select({ week: weekOf, volumeKg: sql`coalesce(sum(${sets.weightKg} * ${sets.reps}), 0)` })
    .from(sets)
    .innerJoin(workoutExercises, eq(workoutExercises.id, sets.workoutExerciseId))
    .innerJoin(workouts, eq(workouts.id, workoutExercises.workoutId))
    .where(and(sinceLastMonday, ne(sets.type, "warmup")))
    .groupBy(weekOf);
  const lifts = await bestLifts(db, userId, BEST_LIFTS);
  const names = await exerciseNames(
    db,
    userId,
    lifts.map((lift) => lift.exerciseId),
  );

  const week = (monday: Date): WeekTotals => {
    const key = utcDay(monday);
    const row = sessions.find((item) => item.week === key);
    return {
      sessions: row?.sessions ?? 0,
      volumeKg: Number(volume.find((item) => item.week === key)?.volumeKg ?? 0),
      durationSeconds: Math.round(Number(row?.durationSeconds ?? 0)),
    };
  };

  return {
    thisWeek: week(thisMonday),
    lastWeek: week(lastMonday),
    streakWeeks: streakWeeks(new Set(weeks.map((item) => item.week)), thisMonday),
    heatmap: { from: utcDay(from), to: utcDay(to), days },
    bestLifts: lifts.map((lift) => ({ ...lift, name: names.get(lift.exerciseId) ?? "Exercise" })),
  };
}
