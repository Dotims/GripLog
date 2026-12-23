import preview from "../../.storybook/preview";

import { SetsTable, type TableSet } from "./SetsTable";

const set = (id: string, values: Partial<TableSet>): TableSet => ({
  id,
  type: "normal",
  weightKg: null,
  reps: null,
  rpe: null,
  durationSeconds: null,
  distanceMeters: null,
  ...values,
});

const meta = preview.meta({ title: "Workout/SetsTable", component: SetsTable });

export const WeightAndReps = meta.story({
  args: {
    caption: "Barbell Bench Press",
    sets: [
      set("w", { type: "warmup", weightKg: 40, reps: 10 }),
      set("1", { weightKg: 82.5, reps: 6, rpe: 8 }),
      set("2", { weightKg: 82.5, reps: 5, rpe: 9 }),
      set("d", { type: "dropset", weightKg: 60, reps: 9 }),
      set("f", { type: "failure", weightKg: 60, reps: 7 }),
    ],
  },
});

export const WithRecords = meta.story({
  args: {
    caption: "Barbell Squat",
    sets: [set("1", { weightKg: 140, reps: 3 }), set("2", { weightKg: 120, reps: 8 })],
    records: new Map([
      ["1", ["Heaviest weight", "Best 1RM"]],
      ["2", ["Best set volume"]],
    ]),
  },
});

/** A column nobody filled in is left out. */
export const BodyweightRepsOnly = meta.story({
  args: {
    caption: "Pull-up",
    sets: [set("1", { reps: 12 }), set("2", { reps: 10 }), set("3", { reps: 8 })],
  },
});

export const Timed = meta.story({
  args: {
    caption: "Plank",
    sets: [set("1", { durationSeconds: 90 }), set("2", { durationSeconds: 75 })],
  },
});

export const DistanceAndTime = meta.story({
  args: {
    caption: "Rowing machine",
    sets: [set("1", { distanceMeters: 2000, durationSeconds: 475 })],
  },
});
