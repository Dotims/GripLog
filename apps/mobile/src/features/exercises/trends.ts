import type { SetType, TrackingType } from "@griplog/core";

import { scoreSets } from "./sessions";

/** How many sessions the small chart in a list row covers. */
export const TREND_SESSIONS = 12;

export type TrendRow = {
  exerciseId: string;
  trackingType: TrackingType;
  workoutId: string;
  type: SetType;
  weightKg: number | null;
  reps: number | null;
  durationSeconds: number | null;
};

/**
 * Per exercise, the number charted for each of its recent sessions, oldest first.
 * Rows must come oldest workout first. An exercise with one session has no trend.
 */
export function exerciseTrends(rows: readonly TrendRow[]): Map<string, number[]> {
  const exercises = new Map<
    string,
    { trackingType: TrackingType; sessions: Map<string, TrendRow[]> }
  >();
  for (const row of rows) {
    let exercise = exercises.get(row.exerciseId);
    if (!exercise) {
      exercise = { trackingType: row.trackingType, sessions: new Map() };
      exercises.set(row.exerciseId, exercise);
    }
    const session = exercise.sessions.get(row.workoutId);
    if (session) session.push(row);
    else exercise.sessions.set(row.workoutId, [row]);
  }

  const trends = new Map<string, number[]>();
  for (const [exerciseId, { trackingType, sessions }] of exercises) {
    const scores = [...sessions.values()]
      .map((sets) => scoreSets(sets, trackingType))
      .filter((score): score is number => score !== null);
    if (scores.length >= 2) trends.set(exerciseId, scores.slice(-TREND_SESSIONS));
  }
  return trends;
}

/** The trend in a word, for screen readers: the newest session against the oldest one charted. */
export function trendWord(trend: readonly number[]): string {
  const change = (trend.at(-1) ?? 0) - (trend[0] ?? 0);
  return change > 0 ? "trending up" : change < 0 ? "trending down" : "holding steady";
}
