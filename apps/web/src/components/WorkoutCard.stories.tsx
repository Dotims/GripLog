import type { FeedWorkout } from "@/lib/queries";

import preview from "../../.storybook/preview";

import { WorkoutCard } from "./WorkoutCard";

const exercise = (name: string, sets: number) => ({
  name,
  sets: Array.from({ length: sets }, (_, index) => ({ id: `${name}-${index}` })),
});

const workout: FeedWorkout = {
  id: "0b7a3f6e-6c1d-4f0e-9a51-2f6f0c1d8e11",
  title: "Lower A",
  startedAt: "2026-12-22T17:17:00.000Z",
  durationSeconds: 4020,
  volumeKg: 15010,
  setCount: 19,
  likeCount: 3,
  likedByMe: false,
  user: { id: "ola", name: "Ola Kowalska", isMe: false },
  exercises: [exercise("Barbell Squat", 6), exercise("Romanian Deadlift", 4)],
};

const meta = preview.meta({ title: "Feed/WorkoutCard", component: WorkoutCard });

export const FromSomeoneYouFollow = meta.story({ args: { workout } });

export const YourOwnAndLiked = meta.story({
  args: {
    workout: {
      ...workout,
      user: { id: "me", name: "Alex Demo", isMe: true },
      likedByMe: true,
      likeCount: 4,
    },
  },
});

/** Three exercises are listed and the rest are counted. */
export const MoreExercisesThanFit = meta.story({
  args: {
    workout: {
      ...workout,
      title: "Full body",
      exercises: [
        exercise("Barbell Squat", 5),
        exercise("Barbell Bench Press - Medium Grip", 4),
        exercise("Bent Over Barbell Row", 4),
        exercise("Standing Calf Raises", 3),
        exercise("Plank", 3),
      ],
    },
  },
});

/** Nothing here may push the card wider than its column. */
export const LongNames = meta.story({
  args: {
    workout: {
      ...workout,
      title: "Saturday session with everything I skipped during the week",
      user: { id: "long", name: "Maximilian Alexander von Hohenzollern-Sigmaringen", isMe: false },
      exercises: [exercise("Single-Arm Half-Kneeling Landmine Press With A Pause At The Top", 3)],
    },
  },
  decorators: [(Story) => <div className="max-w-xs">{Story()}</div>],
});
