import preview from "../../.storybook/preview";

import { BestLiftsTable, type Lift } from "./BestLifts";

const lift = (name: string, weightKg: number, reps: number, oneRepMaxKg: number): Lift => ({
  exerciseId: name.toLowerCase().replaceAll(" ", "-"),
  name,
  weightKg,
  reps,
  oneRepMaxKg,
  achievedAt: "2026-12-01T17:30:00.000Z",
  workoutId: "0b7a3f6e-6c1d-4f0e-9a51-2f6f0c1d8e11",
});

const lifts = [
  lift("Leg Press", 175, 11, 239.2),
  lift("Barbell Deadlift", 142.5, 4, 155.5),
  lift("Barbell Squat", 105, 7, 126),
  lift("Barbell Bench Press - Medium Grip", 82.5, 6, 99),
];

const meta = preview.meta({
  title: "Profile/BestLifts",
  component: BestLiftsTable,
  args: { lifts, workoutHref: (workoutId: string) => `/w/${workoutId}` },
});

export const OnTheDashboard = meta.story();

/** Public profiles have room for the date of each lift. */
export const WithDates = meta.story({ args: { dates: true } });
