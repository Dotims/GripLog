"use client";

import { useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query";

import { graphql } from "@/lib/graphql";
import {
  toggleLikeInFeed,
  toggleLikeInWorkout,
  type FeedPage,
  type WorkoutData,
} from "@/lib/likes";
import type { FeedWorkout } from "@/lib/queries";

export function LikeButton({
  workout,
}: {
  workout: Pick<FeedWorkout, "id" | "likeCount" | "likedByMe">;
}) {
  const queryClient = useQueryClient();
  const toggle = useMutation({
    mutationFn: () =>
      graphql(
        workout.likedByMe
          ? `mutation($id: ID!) { unlikeWorkout(workoutId: $id) { id } }`
          : `mutation($id: ID!) { likeWorkout(workoutId: $id) { id } }`,
        { id: workout.id },
      ),
    onMutate: async () => {
      const feedKey = ["feed"];
      const workoutKey = ["workout", workout.id];
      await Promise.all([
        queryClient.cancelQueries({ queryKey: feedKey }),
        queryClient.cancelQueries({ queryKey: workoutKey }),
      ]);
      const previous = {
        feed: queryClient.getQueryData<InfiniteData<FeedPage>>(feedKey),
        workout: queryClient.getQueryData<WorkoutData>(workoutKey),
      };
      queryClient.setQueryData(feedKey, toggleLikeInFeed(previous.feed, workout.id));
      queryClient.setQueryData(workoutKey, toggleLikeInWorkout(previous.workout, workout.id));
      return previous;
    },
    onError: (_error, _vars, previous) => {
      queryClient.setQueryData(["feed"], previous?.feed);
      queryClient.setQueryData(["workout", workout.id], previous?.workout);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["feed"] });
      queryClient.invalidateQueries({ queryKey: ["workout", workout.id] });
    },
  });

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <button
        type="button"
        aria-pressed={workout.likedByMe}
        onClick={() => toggle.mutate()}
        className="group inline-flex min-h-11 items-center gap-2 rounded-control bg-surface-raised px-3.5 font-semibold text-muted hover:bg-surface-alt hover:text-ink aria-pressed:text-ink"
      >
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="size-4.5 fill-none stroke-current stroke-2 group-aria-pressed:fill-accent group-aria-pressed:stroke-accent"
        >
          <path
            strokeLinejoin="round"
            d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2Z"
          />
        </svg>
        <span className="sr-only">Like, </span>
        {workout.likeCount} {workout.likeCount === 1 ? "like" : "likes"}
      </button>
      {toggle.isError ? (
        <p role="alert" className="text-sm text-error">
          The like did not go through. Try again.
        </p>
      ) : null}
    </div>
  );
}
