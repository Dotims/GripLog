"use client";

import { useInfiniteQuery } from "@tanstack/react-query";

import { feedQuery } from "@/lib/queries";

import { EmptyState, ErrorState, Loading, Skeleton } from "./states";
import { buttonSecondary, card } from "./ui";
import { WorkoutCard } from "./WorkoutCard";

export function FeedSkeleton() {
  return (
    <Loading label="Loading the feed">
      <div className="grid grid-cols-1 gap-3.5">
        {[0, 1, 2].map((item) => (
          <div key={item} className={card}>
            <div className="flex items-center gap-3">
              <Skeleton className="size-10 rounded-full" />
              <div className="grid grid-cols-1 gap-2">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-3 w-40" />
              </div>
            </div>
            <Skeleton className="mt-5 h-6 w-2/3" />
            <Skeleton className="mt-3 h-4 w-1/2" />
            <Skeleton className="mt-6 h-16 w-full" />
          </div>
        ))}
      </div>
    </Loading>
  );
}

export function Feed() {
  const feed = useInfiniteQuery(feedQuery);

  if (feed.isPending) return <FeedSkeleton />;
  if (feed.isError) {
    return <ErrorState title="The feed did not load." onRetry={() => feed.refetch()} />;
  }

  const workouts = feed.data.pages.flatMap((page) => page.feed.items);
  if (workouts.length === 0) {
    return (
      <EmptyState title="No workouts yet.">
        Log a workout in the app and it shows up here after it syncs.
      </EmptyState>
    );
  }

  return (
    <>
      <ul className="grid grid-cols-1 gap-3.5">
        {workouts.map((workout) => (
          <li key={workout.id}>
            <WorkoutCard workout={workout} />
          </li>
        ))}
      </ul>
      {feed.isFetchNextPageError ? (
        <p role="alert" className="mt-4 text-error">
          The next page did not load.
        </p>
      ) : null}
      {feed.hasNextPage ? (
        <button
          type="button"
          className={`${buttonSecondary} mt-6`}
          disabled={feed.isFetchingNextPage}
          onClick={() => feed.fetchNextPage()}
        >
          {feed.isFetchingNextPage ? "Loading" : "Load more"}
        </button>
      ) : null}
    </>
  );
}
