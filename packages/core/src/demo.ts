import { roundToIncrement } from "./progression";
import type { SetType } from "./sets";
import { addWeeks, startOfWeek } from "./stats";

// A made-up training history for demos and screenshots: one lifter, four days a week,
// with the progress, deloads, missed sessions and time off that real logs have.

export type DemoSet = {
  id: string;
  type: SetType;
  weightKg: number | null;
  reps: number | null;
  rpe: number | null;
  durationSeconds: number | null;
  distanceMeters: number | null;
};

export type DemoWorkout = {
  /** Ids are the same on every run and every device, so two copies of the history merge. */
  id: string;
  /** Routine and calendar week, e.g. "upper-a-2973". */
  key: string;
  title: string;
  notes: string | null;
  startedAt: string;
  endedAt: string;
  routineId: string;
  exercises: {
    id: string;
    exerciseId: string;
    notes: string | null;
    supersetId: number | null;
    sets: DemoSet[];
  }[];
};

export type DemoRoutine = {
  id: string;
  key: string;
  name: string;
  notes: string | null;
  exercises: {
    id: string;
    exerciseId: string;
    restSeconds: number;
    supersetId: number | null;
    sets: {
      id: string;
      type: SetType;
      reps: number | null;
      repsMax: number | null;
      durationSeconds: number | null;
    }[];
  }[];
};

export type DemoHistory = {
  profile: {
    firstName: string;
    lastName: string;
    bio: string;
    weeklyGoal: number;
    goal: { exerciseId: string; weightKg: number };
  };
  routines: DemoRoutine[];
  /** Oldest first, none ending after `now`. */
  workouts: DemoWorkout[];
};

type Measure = "weight" | "bodyweight" | "duration";

type Lift = {
  exerciseId: string;
  measure?: Measure;
  /** Estimated 1RM in kg, reps or seconds: where the history starts and what it gains by the end. */
  start: number;
  gain: number;
  reps: [min: number, max: number];
  sets: number;
  incrementKg?: number;
  warmups?: number;
  restSeconds: number;
  superset?: number;
  /** The first lift of the day gets an RPE on every working set. */
  main?: boolean;
};

type Day = {
  key: string;
  name: string;
  weekday: number;
  hour: number;
  minute: number;
  lifts: Lift[];
};

const BENCH = "Barbell_Bench_Press_-_Medium_Grip";

const CALVES: Lift = {
  exerciseId: "Standing_Calf_Raises",
  start: 70,
  gain: 30,
  reps: [12, 15],
  sets: 3,
  incrementKg: 5,
  restSeconds: 60,
};
const PLANK: Lift = {
  exerciseId: "Plank",
  measure: "duration",
  start: 60,
  gain: 55,
  reps: [0, 0],
  sets: 3,
  restSeconds: 60,
};

const DAYS: Day[] = [
  {
    key: "upper-a",
    name: "Upper A",
    weekday: 1,
    hour: 18,
    minute: 0,
    lifts: [
      {
        exerciseId: BENCH,
        start: 72,
        gain: 23,
        reps: [5, 8],
        sets: 4,
        warmups: 2,
        restSeconds: 180,
        main: true,
      },
      {
        exerciseId: "Bent_Over_Barbell_Row",
        start: 62,
        gain: 22,
        reps: [6, 10],
        sets: 3,
        restSeconds: 150,
      },
      {
        exerciseId: "Incline_Dumbbell_Press",
        start: 27,
        gain: 10,
        reps: [8, 12],
        sets: 3,
        incrementKg: 2,
        restSeconds: 120,
      },
      {
        exerciseId: "Wide-Grip_Lat_Pulldown",
        start: 64,
        gain: 18,
        reps: [8, 12],
        sets: 3,
        restSeconds: 90,
      },
      {
        exerciseId: "Side_Lateral_Raise",
        start: 11,
        gain: 4,
        reps: [12, 15],
        sets: 3,
        incrementKg: 1,
        restSeconds: 60,
        superset: 0,
      },
      {
        exerciseId: "Face_Pull",
        start: 24,
        gain: 10,
        reps: [12, 15],
        sets: 3,
        restSeconds: 60,
        superset: 0,
      },
      {
        exerciseId: "Triceps_Pushdown",
        start: 30,
        gain: 12,
        reps: [10, 15],
        sets: 3,
        restSeconds: 60,
      },
    ],
  },
  {
    key: "lower-a",
    name: "Lower A",
    weekday: 2,
    hour: 18,
    minute: 15,
    lifts: [
      {
        exerciseId: "Barbell_Squat",
        start: 92,
        gain: 36,
        reps: [5, 8],
        sets: 4,
        warmups: 2,
        restSeconds: 180,
        main: true,
      },
      {
        exerciseId: "Romanian_Deadlift",
        start: 88,
        gain: 30,
        reps: [8, 10],
        sets: 3,
        restSeconds: 150,
      },
      {
        exerciseId: "Leg_Press",
        start: 170,
        gain: 70,
        reps: [10, 12],
        sets: 3,
        incrementKg: 5,
        restSeconds: 120,
      },
      {
        exerciseId: "Lying_Leg_Curls",
        start: 42,
        gain: 14,
        reps: [10, 12],
        sets: 3,
        restSeconds: 90,
      },
      CALVES,
      PLANK,
    ],
  },
  {
    key: "upper-b",
    name: "Upper B",
    weekday: 4,
    hour: 18,
    minute: 0,
    lifts: [
      {
        exerciseId: "Standing_Military_Press",
        start: 46,
        gain: 14,
        reps: [5, 8],
        sets: 4,
        warmups: 1,
        restSeconds: 150,
        main: true,
      },
      {
        exerciseId: "Pullups",
        measure: "bodyweight",
        start: 6,
        gain: 6,
        reps: [0, 0],
        sets: 4,
        restSeconds: 120,
      },
      {
        exerciseId: "Close-Grip_Barbell_Bench_Press",
        start: 62,
        gain: 18,
        reps: [6, 10],
        sets: 3,
        restSeconds: 150,
      },
      {
        exerciseId: "Seated_Cable_Rows",
        start: 60,
        gain: 20,
        reps: [8, 12],
        sets: 3,
        restSeconds: 90,
      },
      {
        exerciseId: "Dumbbell_Bicep_Curl",
        start: 15,
        gain: 5,
        reps: [10, 12],
        sets: 3,
        incrementKg: 1,
        restSeconds: 60,
        superset: 0,
      },
      {
        exerciseId: "Triceps_Pushdown_-_Rope_Attachment",
        start: 28,
        gain: 10,
        reps: [10, 12],
        sets: 3,
        restSeconds: 60,
        superset: 0,
      },
      {
        exerciseId: "Hammer_Curls",
        start: 15,
        gain: 5,
        reps: [10, 12],
        sets: 2,
        incrementKg: 1,
        restSeconds: 60,
      },
    ],
  },
  {
    key: "lower-b",
    name: "Lower B",
    weekday: 6,
    hour: 10,
    minute: 30,
    lifts: [
      {
        exerciseId: "Barbell_Deadlift",
        start: 118,
        gain: 44,
        reps: [3, 5],
        sets: 3,
        warmups: 2,
        restSeconds: 210,
        main: true,
      },
      {
        exerciseId: "Front_Barbell_Squat",
        start: 70,
        gain: 24,
        reps: [6, 8],
        sets: 3,
        restSeconds: 150,
      },
      {
        exerciseId: "Barbell_Hip_Thrust",
        start: 100,
        gain: 45,
        reps: [8, 12],
        sets: 3,
        incrementKg: 5,
        restSeconds: 120,
      },
      {
        exerciseId: "Leg_Extensions",
        start: 50,
        gain: 18,
        reps: [12, 15],
        sets: 3,
        restSeconds: 60,
      },
      CALVES,
      PLANK,
    ],
  },
];

const NOTES = [
  "Felt strong today.",
  "Short on sleep, kept a rep in the tank.",
  "Gym was packed, changed the order.",
  "Paused the first rep of every set.",
  "Shoulder a bit cranky on the last set.",
  "Rushed, skipped the long rests.",
];

export const DEMO_WEEKS = 56;
/** Weeks ago: two weeks away in the summer. Counted from today so the current week is never one. */
const TIME_OFF = new Set([30, 31]);
const DELOAD_EVERY = 8;
const DELOAD_PHASE = 3;

/** Small seeded generator (mulberry32), so the same day always gets the same history. */
/** Every demo id starts with this, so a server can keep the whole range for its demo account. */
const DEMO_ID_PREFIX = "de300000-";

export function isDemoId(id: string): boolean {
  // Databases compare UUIDs without regard to case, so this must too.
  return id.toLowerCase().startsWith(DEMO_ID_PREFIX);
}

/** A UUID that follows from its parts: the phone and the server give one session one id. */
export function demoId(...parts: (string | number)[]): string {
  const text = ["griplog-demo", ...parts].join("/");
  // cyrb128: four 32-bit words, mixed well enough that a few thousand names never collide.
  let h1 = 1779033703;
  let h2 = 3144134277;
  let h3 = 1013904242;
  let h4 = 2773480762;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ code, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ code, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ code, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ code, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= h2 ^ h3 ^ h4;
  const hex = [h1, h2 ^ h1, h3 ^ h1, h4 ^ h1]
    .map((word) => (word >>> 0).toString(16).padStart(8, "0"))
    .join("");
  // Shaped as a version 4 UUID, which is what the sync contract accepts.
  return `${DEMO_ID_PREFIX}${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20)}`;
}

function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Quick early gains that flatten out, as they do in a second year of training. */
function level(lift: Lift, progress: number): number {
  const curve = (1 - Math.exp(-2.4 * progress)) / (1 - Math.exp(-2.4));
  return lift.start + lift.gain * curve;
}

/** A set before it knows which workout it belongs to. */
type PlainSet = Omit<DemoSet, "id">;

const set = (type: SetType, values: Partial<PlainSet>): PlainSet => ({
  type,
  weightKg: null,
  reps: null,
  rpe: null,
  durationSeconds: null,
  distanceMeters: null,
  ...values,
});

function setsFor(lift: Lift, capacity: number, deload: boolean, rand: () => number): PlainSet[] {
  const count = deload ? Math.max(2, lift.sets - 1) : lift.sets;
  const fatigue = 0.35 + rand() * 0.6;

  if (lift.measure === "duration") {
    return Array.from({ length: count }, (_, i) =>
      set("normal", {
        durationSeconds: Math.max(20, Math.round((capacity * (1 - i * 0.12)) / 5) * 5),
      }),
    );
  }
  if (lift.measure === "bodyweight") {
    return Array.from({ length: count }, (_, i) =>
      set("normal", { reps: Math.max(2, Math.round(capacity - i * (0.6 + fatigue))) }),
    );
  }

  const [min, max] = lift.reps;
  const increment = lift.incrementKg ?? 2.5;
  // The weight moves up only once the reps have climbed: double progression.
  const weightKg = Math.max(
    increment,
    Math.floor(capacity / (1 + (min + max) / 60) / increment) * increment,
  );
  const first = Math.min(max + 1, Math.max(min - 1, Math.round(30 * (capacity / weightKg - 1))));
  const sets: PlainSet[] = [];
  for (let i = 0; i < (lift.warmups ?? 0); i++) {
    const share = lift.warmups === 1 ? 0.6 : 0.5 + i * 0.25;
    sets.push(
      set("warmup", { weightKg: roundToIncrement(weightKg * share, 2.5), reps: i === 0 ? 8 : 4 }),
    );
  }
  for (let i = 0; i < count; i++) {
    const reps = Math.max(min - 2, first - Math.round(i * fatigue));
    const last = i === count - 1;
    sets.push(
      set(last && !lift.main && !deload && rand() < 0.08 ? "failure" : "normal", {
        weightKg,
        reps,
        rpe: lift.main ? Math.min(9.5, (deload ? 6 : 7.5) + i * 0.5) : null,
      }),
    );
  }
  if (!lift.main && !deload && max >= 12 && rand() < 0.07) {
    sets.push(
      set("dropset", { weightKg: roundToIncrement(weightKg * 0.7, increment), reps: max - 2 }),
    );
  }
  return sets;
}

function routineOf(day: Day): DemoRoutine {
  const id = demoId("routine", day.key);
  return {
    id,
    key: day.key,
    name: day.name,
    notes: null,
    exercises: day.lifts.map((lift, at) => ({
      id: demoId(id, at),
      exerciseId: lift.exerciseId,
      restSeconds: lift.restSeconds,
      supersetId: lift.superset ?? null,
      sets: [
        ...Array.from({ length: lift.warmups ?? 0 }, () => ({
          type: "warmup" as const,
          reps: null,
          repsMax: null,
          durationSeconds: null,
        })),
        ...Array.from({ length: lift.sets }, () => ({
          type: "normal" as const,
          reps: lift.measure ? null : lift.reps[0],
          repsMax: lift.measure ? null : lift.reps[1],
          durationSeconds: lift.measure === "duration" ? lift.start : null,
        })),
      ].map((set, setAt) => ({ id: demoId(id, at, setAt), ...set })),
    })),
  };
}

/** Weeks since 1970 of a local Monday, the same whatever the time zone or DST does to its midnight. */
function weekNumber(monday: Date): number {
  return Math.round(
    Date.UTC(monday.getFullYear(), monday.getMonth(), monday.getDate()) / (7 * 24 * 3600 * 1000),
  );
}

export function demoHistory(
  now: Date = new Date(),
  weeks = DEMO_WEEKS,
  seed = 20261023,
): DemoHistory {
  const firstWeek = addWeeks(startOfWeek(now), -(weeks - 1));
  const workouts: DemoWorkout[] = [];

  for (let week = 0; week < weeks; week++) {
    const weekStart = addWeeks(firstWeek, week);
    const calendarWeek = weekNumber(weekStart);
    const ago = weeks - 1 - week;
    const deload = ago % DELOAD_EVERY === DELOAD_PHASE;
    // The first sessions back after time off are lighter.
    const comeback = ago === 29 ? 0.93 : ago === 28 ? 0.97 : 1;
    const recent = ago < 7;

    for (const day of DAYS) {
      // A generator per calendar day: next Monday the same days get the same sessions again.
      const rand = random(seed + calendarWeek * 7 + day.weekday);
      const skipped = rand() < 0.11;
      const form = 1 + (rand() - 0.5) * 0.03 - (rand() < 0.07 ? 0.04 : 0);
      const startOffset = Math.round((rand() - 0.5) * 50);
      const pace = 0.9 + rand() * 0.25;
      const note = rand() < 0.1 ? NOTES[Math.floor(rand() * NOTES.length)]! : null;
      const key = `${day.key}-${calendarWeek}`;
      const id = demoId("workout", key);
      const exercises = day.lifts.map((lift, at) => {
        const progress = (week + day.weekday / 7) / weeks;
        const capacity = level(lift, progress) * form * comeback * (deload ? 0.9 : 1);
        return {
          id: demoId(id, at),
          exerciseId: lift.exerciseId,
          notes: null,
          supersetId: lift.superset ?? null,
          sets: setsFor(lift, capacity, deload, rand).map((set, setAt) => ({
            id: demoId(id, at, setAt),
            ...set,
          })),
        };
      });
      if (TIME_OFF.has(ago) || (skipped && !recent)) continue;

      const startedAt = new Date(weekStart);
      startedAt.setDate(startedAt.getDate() + day.weekday - 1);
      startedAt.setHours(day.hour, day.minute + startOffset, 0, 0);
      // Eight minutes to warm up, two to set up each exercise, then the sets and their rests.
      const seconds = day.lifts.reduce(
        (sum, lift, i) => sum + 120 + exercises[i]!.sets.length * (lift.restSeconds * 0.8 + 45),
        480,
      );
      const endedAt = new Date(startedAt.getTime() + Math.round((seconds * pace) / 60) * 60_000);
      if (endedAt.getTime() > now.getTime()) continue;

      workouts.push({
        id,
        key,
        title: day.name,
        notes: note,
        startedAt: startedAt.toISOString(),
        endedAt: endedAt.toISOString(),
        routineId: demoId("routine", day.key),
        exercises,
      });
    }
  }

  return {
    profile: {
      firstName: "Alex",
      lastName: "Demo",
      bio: "Upper and lower, four days a week. Chasing a 100 kg bench.",
      weeklyGoal: 4,
      goal: { exerciseId: BENCH, weightKg: 100 },
    },
    routines: DAYS.map(routineOf),
    workouts,
  };
}
