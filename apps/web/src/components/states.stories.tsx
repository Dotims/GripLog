import { fn } from "storybook/test";

import preview from "../../.storybook/preview";

import { EmptyState, ErrorState, Loading, Skeleton } from "./states";

const meta = preview.meta({ title: "Foundations/States" });

export const LoadingFeed = meta.story(() => (
  <Loading label="Loading the feed">
    <div className="grid gap-3">
      <Skeleton className="h-6 w-48" />
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-28 w-full" />
    </div>
  </Loading>
));

export const Empty = meta.story(() => (
  <EmptyState title="No workouts yet">
    Workouts from you and the people you follow show up here.
  </EmptyState>
));

export const FailedWithRetry = meta.story(() => (
  <ErrorState title="The feed did not load" onRetry={fn()} />
));

export const FailedForGood = meta.story(() => (
  <ErrorState title="This workout is private">Its owner has not published it.</ErrorState>
));
