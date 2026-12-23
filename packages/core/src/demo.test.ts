import { describe, expect, it } from "vitest";

import { demoHistory } from "./demo";
import { weeklyGoal } from "./goals";
import { bestOneRepMax } from "./progression";
import { SET_LIMITS } from "./sets";

// A Wednesday evening, local time.
const NOW = new Date(2026, 11, 23, 21, 0, 0);

describe("demoHistory", () => {
  const history = demoHistory(NOW);

  it("is the same every time for the same day", () => {
    expect(demoHistory(NOW)).toEqual(history);
  });

  it("keeps the past as it was when the day moves on", () => {
    const tomorrow = demoHistory(new Date(2026, 11, 24, 21, 0, 0));
    const known = new Map(tomorrow.workouts.map((workout) => [workout.key, workout]));

    for (const workout of history.workouts) expect(known.get(workout.key)).toEqual(workout);
    expect(tomorrow.workouts.length).toBe(history.workouts.length + 1);
  });

  it("covers a year of training without a single workout in the future", () => {
    expect(history.workouts.length).toBeGreaterThan(170);
    expect(history.workouts.length).toBeLessThan(220);
    const starts = history.workouts.map((workout) => new Date(workout.startedAt).getTime());
    expect([...starts].sort((a, b) => a - b)).toEqual(starts);
    for (const workout of history.workouts) {
      expect(new Date(workout.endedAt).getTime()).toBeLessThanOrEqual(NOW.getTime());
      expect(new Date(workout.endedAt).getTime()).toBeGreaterThan(
        new Date(workout.startedAt).getTime(),
      );
    }
  });

  it("gives every workout a unique key and sets a gym could have seen", () => {
    expect(new Set(history.workouts.map((workout) => workout.key)).size).toBe(
      history.workouts.length,
    );
    for (const workout of history.workouts) {
      const minutes =
        (new Date(workout.endedAt).getTime() - new Date(workout.startedAt).getTime()) / 60_000;
      expect(minutes).toBeGreaterThan(35);
      expect(minutes).toBeLessThan(110);
      for (const exercise of workout.exercises) {
        expect(exercise.sets.length).toBeGreaterThan(0);
        for (const set of exercise.sets) {
          expect(set.weightKg ?? 0).toBeLessThanOrEqual(SET_LIMITS.maxWeightKg);
          if (set.weightKg !== null) expect(set.weightKg).toBeGreaterThan(0);
          if (set.reps !== null) expect(set.reps).toBeGreaterThanOrEqual(2);
          if (set.reps !== null) expect(set.reps).toBeLessThanOrEqual(20);
          if (set.rpe !== null) expect(set.rpe).toBeLessThanOrEqual(10);
        }
      }
    }
  });

  it("shows progress on the goal lift without reaching the goal yet", () => {
    const { goal } = history.profile;
    const bench = history.workouts.flatMap((workout) =>
      workout.exercises
        .filter((exercise) => exercise.exerciseId === goal.exerciseId)
        .map((exercise) => bestOneRepMax(exercise.sets) ?? 0),
    );
    const average = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

    expect(average(bench.slice(-6))).toBeGreaterThan(average(bench.slice(0, 6)) + 12);
    expect(Math.max(...bench)).toBeLessThan(goal.weightKg);
    expect(Math.max(...bench)).toBeGreaterThan(goal.weightKg * 0.88);
  });

  it("leaves the lifter on a streak", () => {
    const starts = history.workouts.map((workout) => workout.startedAt);
    const week = weeklyGoal(starts, history.profile.weeklyGoal, NOW);

    expect(week.streak).toBeGreaterThanOrEqual(5);
    // Monday and Tuesday are done by Wednesday evening.
    expect(week.thisWeek).toBe(2);
  });

  it("has time off and missed sessions, like a real log", () => {
    const perWeek = new Map<string, number>();
    for (const workout of history.workouts) {
      const weeksAgo = workout.key.split("-").at(-1)!;
      perWeek.set(weeksAgo, (perWeek.get(weeksAgo) ?? 0) + 1);
    }

    expect(perWeek.has("31")).toBe(false);
    expect(perWeek.has("30")).toBe(false);
    expect([...perWeek.values()].some((count) => count < 4)).toBe(true);
  });

  it("describes the four routines the workouts came from", () => {
    expect(history.routines.map((routine) => routine.name)).toEqual([
      "Upper A",
      "Lower A",
      "Upper B",
      "Lower B",
    ]);
    const keys = new Set(history.routines.map((routine) => routine.key));
    for (const workout of history.workouts) expect(keys.has(workout.routineKey)).toBe(true);
  });
});
