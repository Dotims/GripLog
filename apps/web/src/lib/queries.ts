import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";

import { graphql } from "./graphql";

export type FeedWorkout = {
  id: string;
  title: string;
  startedAt: string;
  durationSeconds: number;
  volumeKg: number;
  setCount: number;
  likeCount: number;
  likedByMe: boolean;
  user: { id: string; name: string; isMe: boolean };
  exercises: { name: string; sets: { id: string }[] }[];
};

export type WorkoutSet = {
  id: string;
  type: string;
  weightKg: number | null;
  reps: number | null;
  rpe: number | null;
  durationSeconds: number | null;
  distanceMeters: number | null;
};

export type WorkoutDetail = Omit<FeedWorkout, "exercises"> & {
  notes: string | null;
  exercises: { id: string; name: string; exerciseId: string; sets: WorkoutSet[] }[];
};

export type ExerciseSummary = {
  exerciseId: string;
  name: string;
  sessionCount: number;
  lastPerformedAt: string;
};

export type ExerciseProgress = {
  name: string;
  points: {
    performedAt: string;
    bestOneRepMax: number | null;
    topWeightKg: number;
    volumeKg: number;
  }[];
  suggestion: { kind: string; weightKg: number | null; reps: number | null; reason: string };
};

export type WeekTotals = { sessions: number; volumeKg: number; durationSeconds: number };

export type BestLift = {
  exerciseId: string;
  name: string;
  weightKg: number;
  reps: number;
  oneRepMaxKg: number;
  achievedAt: string;
  workoutId: string;
};

export type Overview = {
  me: { readOnly: boolean; workoutCount: number };
  overview: {
    thisWeek: WeekTotals;
    lastWeek: WeekTotals;
    streakWeeks: number;
    heatmap: { from: string; to: string; days: { date: string; workouts: number }[] };
    bestLifts: BestLift[];
  };
};

const CARD_FIELDS = `
  id title startedAt durationSeconds volumeKg setCount likeCount likedByMe
  user { id name isMe }
`;

export const feedQuery = infiniteQueryOptions({
  queryKey: ["feed"],
  queryFn: ({ pageParam }) =>
    graphql<{ feed: { items: FeedWorkout[]; nextCursor: string | null } }>(
      `query Feed($after: String) { feed(first: 10, after: $after) { nextCursor items { ${CARD_FIELDS} exercises { name sets { id } } } } }`,
      { after: pageParam },
    ),
  initialPageParam: null as string | null,
  getNextPageParam: (last) => last.feed.nextCursor,
});

export const workoutQuery = (id: string) =>
  queryOptions({
    queryKey: ["workout", id],
    queryFn: () =>
      graphql<{ workout: WorkoutDetail | null }>(
        `query Workout($id: ID!) { workout(id: $id) { ${CARD_FIELDS} notes exercises { id name exerciseId sets { id type weightKg reps rpe durationSeconds distanceMeters } } } }`,
        { id },
      ),
  });

const WEEK_FIELDS = "sessions volumeKg durationSeconds";

export const overviewQuery = queryOptions({
  queryKey: ["overview"],
  queryFn: () =>
    graphql<Overview>(`
      {
        me { readOnly workoutCount }
        overview {
          thisWeek { ${WEEK_FIELDS} }
          lastWeek { ${WEEK_FIELDS} }
          streakWeeks
          heatmap { from to days { date workouts } }
          bestLifts { exerciseId name weightKg reps oneRepMaxKg achievedAt workoutId }
        }
      }
    `),
});

export const myExercisesQuery = queryOptions({
  queryKey: ["my-exercises"],
  queryFn: () =>
    graphql<{ myExercises: ExerciseSummary[] }>(`
      {
        myExercises {
          exerciseId
          name
          sessionCount
          lastPerformedAt
        }
      }
    `),
});

export const progressQuery = (exerciseId: string) =>
  queryOptions({
    queryKey: ["progress", exerciseId],
    queryFn: () =>
      graphql<{ exerciseProgress: ExerciseProgress }>(
        `
          query Progress($id: String!) {
            exerciseProgress(exerciseId: $id) {
              name
              points {
                performedAt
                bestOneRepMax
                topWeightKg
                volumeKg
              }
              suggestion {
                kind
                weightKg
                reps
                reason
              }
            }
          }
        `,
        { id: exerciseId },
      ),
  });
