"use client";

import { formatDuration } from "@griplog/core";
import { useQuery } from "@tanstack/react-query";

import { formatVolume, plural } from "@/lib/format";
import { overviewQuery, type Overview as OverviewData } from "@/lib/queries";

import { BestLiftsTable } from "./BestLifts";
import { Heatmap } from "./Heatmap";
import { EmptyState, ErrorState, Loading, Skeleton } from "./states";
import { card } from "./ui";

const sectionTitle = "text-xl font-bold tracking-tight";

/** This week next to the last one, and how many weeks in a row had a workout. */
export function weekFigures({ thisWeek, lastWeek, streakWeeks }: OverviewData["overview"]) {
  return [
    {
      label: "Sessions",
      value: String(thisWeek.sessions),
      note: `${lastWeek.sessions} last week`,
    },
    {
      label: "Volume",
      value: formatVolume(thisWeek.volumeKg),
      note: `${formatVolume(lastWeek.volumeKg)} last week`,
    },
    {
      label: "Time",
      value: formatDuration(thisWeek.durationSeconds),
      note: `${formatDuration(lastWeek.durationSeconds)} last week`,
    },
    {
      label: "Streak",
      value: plural(streakWeeks, "week"),
      note: streakWeeks === 0 ? "a workout this week starts one" : "in a row with a workout",
    },
  ];
}

function OverviewSkeleton() {
  return (
    <Loading label="Loading your overview">
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
        <Skeleton className="h-40 rounded-card lg:col-span-2" />
        <Skeleton className="h-72 rounded-card" />
        <Skeleton className="h-72 rounded-card" />
      </div>
    </Loading>
  );
}

export function Overview() {
  const query = useQuery(overviewQuery);

  if (query.isPending) return <OverviewSkeleton />;
  if (query.isError) {
    return <ErrorState title="Your overview did not load." onRetry={() => query.refetch()} />;
  }

  const { me, overview } = query.data;
  return (
    <>
      {me.readOnly ? (
        <p className="mb-3.5 rounded-control bg-surface-raised px-4 py-3 text-sm">
          This is the shared demo account. It is read-only: you can look around and like workouts.
        </p>
      ) : null}
      {me.workoutCount === 0 ? (
        <EmptyState title="Nothing logged yet.">
          Log a workout in the app and your week shows up here after it syncs.
        </EmptyState>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          <section aria-labelledby="overview-week" className={`${card} lg:col-span-2`}>
            <h2 id="overview-week" className={sectionTitle}>
              This week
            </h2>
            <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 sm:gap-y-5 lg:grid-cols-4">
              {weekFigures(overview).map((figure) => (
                <div
                  key={figure.label}
                  className="flex items-baseline justify-between gap-4 sm:block"
                >
                  <dt className="text-sm text-muted">{figure.label}</dt>
                  <dd className="text-right sm:mt-1 sm:text-left">
                    <span className="block text-xl font-semibold whitespace-nowrap">
                      {figure.value}
                    </span>
                    <span className="block text-sm text-muted">{figure.note}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby="overview-days" className={card}>
            <h2 id="overview-days" className={sectionTitle}>
              Training days
            </h2>
            <div className="mt-4">
              <Heatmap heatmap={overview.heatmap} />
            </div>
          </section>

          <section aria-labelledby="overview-lifts" className={card}>
            <h2 id="overview-lifts" className={sectionTitle}>
              Best lifts
            </h2>
            {overview.bestLifts.length === 0 ? (
              <p className="mt-3 text-muted">No weighted lifts yet.</p>
            ) : (
              <BestLiftsTable lifts={overview.bestLifts} workoutHref={(id) => `/workouts/${id}`} />
            )}
          </section>
        </div>
      )}
    </>
  );
}
