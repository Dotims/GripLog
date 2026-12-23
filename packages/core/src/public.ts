import { z } from "zod";

import { RECORD_KINDS } from "./records";
import { SET_TYPES } from "./sets";

// Contract of the pages anyone can open without an account: no email, notes or user ids in here.

export const HANDLE_LIMITS = { min: 3, max: 24 } as const;

/** The name in /u/<handle>. Stored in lowercase, so two handles never differ only by case. */
export const handleSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(HANDLE_LIMITS.min, `Use at least ${HANDLE_LIMITS.min} characters.`)
  .max(HANDLE_LIMITS.max, `Use at most ${HANDLE_LIMITS.max} characters.`)
  .regex(
    /^[a-z0-9](?:[a-z0-9_-]*[a-z0-9])?$/,
    "Use letters, digits, hyphens and underscores. Start and end with a letter or digit.",
  );

/** What a signed-in user can change: private by default, and public needs a handle. */
export const publicProfileSettingsSchema = z
  .object({
    /** null gives the handle up. */
    handle: handleSchema.nullable(),
    isPublic: z.boolean(),
  })
  .refine((settings) => !settings.isPublic || settings.handle !== null, {
    path: ["handle"],
    message: "Choose a handle before making the profile public.",
  });

const timestamp = z.iso.datetime({ offset: true });
/** A calendar day in UTC, as YYYY-MM-DD. */
const day = z.iso.date();
const count = z.int().min(0);

export const publicSetSchema = z.object({
  id: z.uuid(),
  type: z.enum(SET_TYPES),
  weightKg: z.number().nullable(),
  reps: z.int().nullable(),
  rpe: z.number().nullable(),
  durationSeconds: z.int().nullable(),
  distanceMeters: z.int().nullable(),
});

export const publicWorkoutSummarySchema = z.object({
  id: z.uuid(),
  title: z.string(),
  startedAt: timestamp,
  durationSeconds: count,
  volumeKg: z.number(),
  /** Working sets, as everywhere else in the app. */
  setCount: count,
  exerciseNames: z.array(z.string()),
});

export const publicBestLiftSchema = z.object({
  exerciseId: z.string(),
  name: z.string(),
  /** The set with the best estimated 1RM for this exercise. */
  weightKg: z.number(),
  reps: z.int(),
  oneRepMaxKg: z.number(),
  achievedAt: timestamp,
  workoutId: z.uuid(),
});

export const publicProfileSchema = z.object({
  handle: z.string(),
  name: z.string(),
  bio: z.string().nullable(),
  totals: z.object({
    workouts: count,
    sets: count,
    volumeKg: z.number(),
    durationSeconds: count,
    firstWorkoutAt: timestamp.nullable(),
  }),
  /** Whole weeks, Monday first, ending with the current one; only days with a workout are listed. */
  heatmap: z.object({
    from: day,
    to: day,
    days: z.array(z.object({ date: day, workouts: z.int().min(1) })),
  }),
  recentWorkouts: z.array(publicWorkoutSummarySchema),
  bestLifts: z.array(publicBestLiftSchema),
});

export const publicWorkoutSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  startedAt: timestamp,
  durationSeconds: count,
  volumeKg: z.number(),
  setCount: count,
  athlete: z.object({ handle: z.string(), name: z.string() }),
  exercises: z.array(
    z.object({
      id: z.uuid(),
      exerciseId: z.string(),
      name: z.string(),
      sets: z.array(publicSetSchema),
    }),
  ),
  /** Bests this workout beat, compared with everything the athlete logged before it. */
  records: z.array(
    z.object({
      exerciseId: z.string(),
      exerciseName: z.string(),
      kind: z.enum(RECORD_KINDS),
      value: z.number(),
      setId: z.uuid(),
    }),
  ),
});

export type PublicProfileSettings = z.infer<typeof publicProfileSettingsSchema>;
export type PublicSet = z.infer<typeof publicSetSchema>;
export type PublicWorkoutSummary = z.infer<typeof publicWorkoutSummarySchema>;
export type PublicBestLift = z.infer<typeof publicBestLiftSchema>;
export type PublicProfile = z.infer<typeof publicProfileSchema>;
export type PublicWorkout = z.infer<typeof publicWorkoutSchema>;
