"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { use } from "react";

import { formatDay, workoutFacts } from "@/lib/format";
import { workoutQuery } from "@/lib/queries";

import { Facts } from "./Facts";
import { LikeButton } from "./LikeButton";
import { SetsTable } from "./SetsTable";
import { EmptyState, ErrorState, Loading, Skeleton } from "./states";
import { card, pageTitle, textLink } from "./ui";

export function WorkoutSkeleton() {
  return (
    <Loading label="Loading the workout">
      <Skeleton className="h-9 w-2/3" />
      <Skeleton className="mt-4 h-4 w-1/2" />
      <div className="mt-8 grid grid-cols-1 gap-3.5">
        {[0, 1].map((item) => (
          <div key={item} className={card}>
            <Skeleton className="h-5 w-40" />
            <Skeleton className="mt-4 h-24 w-full" />
          </div>
        ))}
      </div>
    </Loading>
  );
}

export function WorkoutView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const query = useQuery(workoutQuery(id));

  if (query.isPending) return <WorkoutSkeleton />;
  if (query.isError) {
    return <ErrorState title="The workout did not load." onRetry={() => query.refetch()} />;
  }

  const workout = query.data.workout;
  if (!workout) {
    return (
      <EmptyState title="This workout does not exist or was deleted.">
        <Link href="/" className={textLink}>
          Back to the feed
        </Link>
      </EmptyState>
    );
  }

  return (
    <article>
      <h1 className={pageTitle}>{workout.title}</h1>
      <p className="mt-2 text-muted">
        {workout.user.isMe ? "Your workout" : workout.user.name}
        {" · "}
        <time dateTime={workout.startedAt}>{formatDay(workout.startedAt)}</time>
      </p>
      <Facts className="mt-1" items={workoutFacts(workout)} />
      {workout.notes ? <p className="mt-4 max-w-prose">{workout.notes}</p> : null}
      <div className="mt-5">
        <LikeButton workout={workout} />
      </div>
      <div className="mt-8 grid grid-cols-1 gap-3.5">
        {workout.exercises.map((exercise) => (
          <section key={exercise.id} className={card}>
            <h2 className="mb-2 text-lg font-semibold">
              {workout.user.isMe ? (
                <Link
                  href={`/progress?exercise=${encodeURIComponent(exercise.exerciseId)}`}
                  className={textLink}
                >
                  {exercise.name}
                </Link>
              ) : (
                exercise.name
              )}
            </h2>
            <SetsTable caption={`${exercise.name} sets`} sets={exercise.sets} />
          </section>
        ))}
      </div>
    </article>
  );
}
