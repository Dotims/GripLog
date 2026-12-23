import { describe, expect, it } from "vitest";
import { z } from "zod";

import { demoHistory, isDemoId } from "./demo";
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

  it("keeps a session on its day when the weeks move on", () => {
    const nextWeek = demoHistory(new Date(2026, 11, 30, 21, 0, 0));
    const known = new Map(nextWeek.workouts.map((workout) => [workout.key, workout]));
    const shared = history.workouts.filter((workout) => known.has(workout.key));

    expect(shared.length).toBeGreaterThan(history.workouts.length * 0.9);
    for (const workout of shared) {
      expect(known.get(workout.key)).toMatchObject({
        title: workout.title,
        startedAt: workout.startedAt,
        notes: workout.notes,
      });
    }
  });

  it("has time off and missed sessions, like a real log", () => {
    const starts = history.workouts.map((workout) => new Date(workout.startedAt).getTime());
    const gaps = starts.slice(1).map((start, i) => (start - starts[i]!) / (24 * 3600 * 1000));
    const perWeek = new Map<string, number>();
    for (const workout of history.workouts) {
      const week = workout.key.split("-").at(-1)!;
      perWeek.set(week, (perWeek.get(week) ?? 0) + 1);
    }

    // Two weeks away show up as one gap of more than a fortnight.
    expect(Math.max(...gaps)).toBeGreaterThan(14);
    expect([...perWeek.values()].some((count) => count < 4)).toBe(true);
  });

  it("gives every row an id that is a UUID, unique, and the same on the next run", () => {
    const ids = [
      ...history.routines.flatMap((routine) => [
        routine.id,
        ...routine.exercises.flatMap((exercise) => [
          exercise.id,
          ...exercise.sets.map((s) => s.id),
        ]),
      ]),
      ...history.workouts.flatMap((workout) => [
        workout.id,
        ...workout.exercises.flatMap((exercise) => [
          exercise.id,
          ...exercise.sets.map((s) => s.id),
        ]),
      ]),
    ];

    expect(ids.length).toBeGreaterThan(5000);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => z.uuid().safeParse(id).success)).toBe(true);
    // All in the range a server reserves for its demo account, where no random UUID will land.
    expect(ids.every(isDemoId)).toBe(true);
    expect(isDemoId(ids[0]!.toUpperCase())).toBe(true);
    expect(isDemoId("3f1f8a2e-5b7c-4d0e-9a6b-2c8d4e1f7a90")).toBe(false);
    expect(demoHistory(NOW).workouts.map((workout) => workout.id)).toEqual(
      history.workouts.map((workout) => workout.id),
    );
    const routineIds = new Set(history.routines.map((routine) => routine.id));
    expect(history.workouts.every((workout) => routineIds.has(workout.routineId))).toBe(true);
  });

  it("describes the four routines the workouts came from", () => {
    expect(history.routines.map((routine) => routine.name)).toEqual([
      "Upper A",
      "Lower A",
      "Upper B",
      "Lower B",
    ]);
  });
});
