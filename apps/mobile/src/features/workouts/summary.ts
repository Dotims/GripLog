import {
  formatDuration,
  formatNumber,
  toDisplayWeight,
  totalVolume,
  workingSetCount,
  type SetLike,
  type TrackingType,
  type WeightUnit,
} from "@griplog/core";

import { durationSeconds } from "@/lib/dates";

type SummarisableWorkout = {
  startedAt: string;
  endedAt: string;
  exercises: {
    exerciseId?: string;
    exercise: { name: string; trackingType?: TrackingType };
    sets: SetLike[];
  }[];
  records: unknown[];
};

export type WorkoutSummary = {
  durationSeconds: number;
  volumeKg: number;
  sets: number;
  records: number;
  exercises: { exerciseId?: string; name: string; sets: number; trackingType?: TrackingType }[];
};

export function summariseWorkout(workout: SummarisableWorkout): WorkoutSummary {
  const allSets = workout.exercises.flatMap((e) => e.sets);
  return {
    durationSeconds: durationSeconds(workout.startedAt, workout.endedAt),
    volumeKg: totalVolume(allSets),
    sets: workingSetCount(allSets),
    records: workout.records.length,
    exercises: workout.exercises.map((e) => ({
      exerciseId: e.exerciseId,
      name: e.exercise.name,
      sets: e.sets.length,
      trackingType: e.exercise.trackingType,
    })),
  };
}

/** One line for lists: "1h 07m · 15 010 kg · 19 sets". */
export function summaryLine(summary: WorkoutSummary, unit: WeightUnit): string {
  return [
    formatDuration(summary.durationSeconds),
    `${formatNumber(toDisplayWeight(summary.volumeKg, unit), 0)} ${unit}`,
    `${summary.sets} ${summary.sets === 1 ? "set" : "sets"}`,
  ].join(" · ");
}
