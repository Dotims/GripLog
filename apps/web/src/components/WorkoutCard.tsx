import Link from "next/link";

import { formatDay, plural, workoutFacts } from "@/lib/format";
import type { FeedWorkout } from "@/lib/queries";

import { Avatar } from "./Avatar";
import { Facts } from "./Facts";
import { LikeButton } from "./LikeButton";
import { card } from "./ui";

const VISIBLE_EXERCISES = 3;

export function WorkoutCard({ workout }: { workout: FeedWorkout }) {
  const hidden = workout.exercises.length - VISIBLE_EXERCISES;
  return (
    <article className={card}>
      <div className="flex items-center gap-3">
        <Avatar name={workout.user.name} />
        <div className="min-w-0">
          <p className="truncate font-semibold">{workout.user.isMe ? "You" : workout.user.name}</p>
          <p className="text-sm text-muted">
            <time dateTime={workout.startedAt}>{formatDay(workout.startedAt)}</time>
          </p>
        </div>
      </div>
      <h2 className="mt-4 text-xl font-bold tracking-tight">
        <Link href={`/workouts/${workout.id}`} className="underline-offset-4 hover:underline">
          {workout.title}
        </Link>
      </h2>
      <Facts className="mt-1 text-sm" items={workoutFacts(workout)} />
      {workout.exercises.length > 0 ? (
        <ul className="mt-4 grid grid-cols-1 gap-2 border-t border-hairline pt-4">
          {workout.exercises.slice(0, VISIBLE_EXERCISES).map((exercise, index) => (
            <li key={index} className="flex justify-between gap-4">
              <span className="truncate">{exercise.name}</span>
              <span className="shrink-0 text-sm text-muted">
                {plural(exercise.sets.length, "set")}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {hidden > 0 ? (
        <p className="mt-2 text-sm text-muted">and {plural(hidden, "more exercise")}</p>
      ) : null}
      <div className="mt-4">
        <LikeButton workout={workout} />
      </div>
    </article>
  );
}
