"use client";

import { formatNumber } from "@griplog/core";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useId, useState } from "react";

import { plural } from "@/lib/format";
import { myExercisesQuery, progressQuery, type ExerciseSummary } from "@/lib/queries";

import { LineChart } from "./LineChart";
import { EmptyState, ErrorState, Loading, Skeleton } from "./states";
import { buttonSecondary, card, input } from "./ui";

type Metric = "bestOneRepMax" | "topWeightKg" | "volumeKg";

/** label is what the switch says, title what the chart is called. */
const METRICS: { value: Metric; label: string; title: string }[] = [
  { value: "bestOneRepMax", label: "Est. 1RM", title: "Estimated 1RM" },
  { value: "topWeightKg", label: "Top weight", title: "Top weight" },
  { value: "volumeKg", label: "Volume", title: "Volume" },
];

const layout = "grid grid-cols-1 items-start gap-3.5 lg:grid-cols-[19rem_minmax(0,1fr)]";

export function ProgressSkeleton() {
  return (
    <Loading label="Loading your exercises">
      <div className={layout}>
        <div className={card}>
          <Skeleton className="h-12 w-full" />
          <Skeleton className="mt-4 hidden h-64 w-full lg:block" />
        </div>
        <ChartSkeleton />
      </div>
    </Loading>
  );
}

function ChartSkeleton() {
  return (
    <div className={card}>
      <Skeleton className="h-6 w-48" />
      <Skeleton className="mt-4 h-10 w-72 max-w-full" />
      <Skeleton className="mt-5 h-52 w-full" />
    </div>
  );
}

export function Progress() {
  const searchParams = useSearchParams();
  const exercises = useQuery(myExercisesQuery);
  const [metric, setMetric] = useState<Metric>("bestOneRepMax");
  const [pickerOpen, setPickerOpen] = useState(false);
  const pickerId = useId();

  if (exercises.isPending) return <ProgressSkeleton />;
  if (exercises.isError) {
    return <ErrorState title="Your exercises did not load." onRetry={() => exercises.refetch()} />;
  }

  const all = exercises.data.myExercises;
  const first = all[0];
  if (!first) {
    return (
      <EmptyState title="No exercises yet.">
        Log a workout in the app and every exercise in it shows up here.
      </EmptyState>
    );
  }

  const selectedId = searchParams.get("exercise") ?? first.exerciseId;
  const selected = all.find((exercise) => exercise.exerciseId === selectedId);

  const select = (exerciseId: string) => {
    // Shallow: the URL changes for sharing and the back button, the server is not asked again.
    window.history.pushState(null, "", `/progress?exercise=${encodeURIComponent(exerciseId)}`);
    setPickerOpen(false);
  };

  return (
    <div className={layout}>
      <div className={`${card} lg:sticky lg:top-6`}>
        <button
          type="button"
          className={`${buttonSecondary} w-full justify-between lg:hidden`}
          aria-expanded={pickerOpen}
          aria-controls={pickerId}
          onClick={() => setPickerOpen((open) => !open)}
        >
          <span className="truncate">{selected?.name ?? "Choose an exercise"}</span>
          <span className="shrink-0 text-sm font-medium text-muted">
            {pickerOpen ? "Close" : "Change"}
          </span>
        </button>
        <div id={pickerId} className={pickerOpen ? "mt-4 lg:mt-0" : "hidden lg:block"}>
          <ExercisePicker exercises={all} selectedId={selectedId} onSelect={select} />
        </div>
      </div>
      <ExerciseProgressPanel exerciseId={selectedId} metric={metric} onMetric={setMetric} />
    </div>
  );
}

function ExercisePicker({
  exercises,
  selectedId,
  onSelect,
}: {
  exercises: ExerciseSummary[];
  selectedId: string;
  onSelect: (exerciseId: string) => void;
}) {
  const filterId = useId();
  const [filter, setFilter] = useState("");
  const visible = exercises.filter((exercise) =>
    exercise.name.toLowerCase().includes(filter.trim().toLowerCase()),
  );

  return (
    <>
      <label htmlFor={filterId} className="sr-only">
        Filter exercises
      </label>
      <input
        id={filterId}
        type="search"
        className={input}
        placeholder="Filter exercises"
        value={filter}
        onChange={(event) => setFilter(event.target.value)}
      />
      {visible.length === 0 ? (
        <p className="mt-4 text-muted">No exercise matches that filter.</p>
      ) : (
        <ul aria-label="Exercises" className="scroll-thin -mx-2 mt-3 max-h-[28rem] overflow-y-auto">
          {visible.map((exercise) => (
            <li key={exercise.exerciseId}>
              <button
                type="button"
                aria-current={exercise.exerciseId === selectedId ? "true" : undefined}
                onClick={() => onSelect(exercise.exerciseId)}
                className="relative flex min-h-11 w-full items-center justify-between gap-3 rounded-control px-4 py-2 text-left text-muted before:absolute before:inset-y-3 before:left-0 before:w-[3px] before:rounded-full hover:bg-surface-raised hover:text-ink aria-[current=true]:bg-surface-raised aria-[current=true]:font-semibold aria-[current=true]:text-ink aria-[current=true]:before:bg-accent"
              >
                <span>{exercise.name}</span>
                <span className="shrink-0 text-sm font-normal text-muted">
                  {plural(exercise.sessionCount, "session")}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function ExerciseProgressPanel({
  exerciseId,
  metric,
  onMetric,
}: {
  exerciseId: string;
  metric: Metric;
  onMetric: (metric: Metric) => void;
}) {
  const progress = useQuery(progressQuery(exerciseId));

  if (progress.isPending) {
    return (
      <Loading label="Loading the chart">
        <ChartSkeleton />
      </Loading>
    );
  }
  if (progress.isError) {
    return <ErrorState title="The chart did not load." onRetry={() => progress.refetch()} />;
  }

  const { name, points, suggestion } = progress.data.exerciseProgress;
  const visible = points.filter((point) => point[metric] !== null);
  const metricTitle = METRICS.find((item) => item.value === metric)!.title;

  return (
    <div className="grid grid-cols-1 gap-3.5">
      {suggestion.kind !== "no_data" && suggestion.reps !== null ? (
        <section className={card}>
          <h2 className="text-sm font-medium text-muted">Next session</h2>
          <p className="mt-1 text-3xl font-bold tracking-tight">
            {suggestion.weightKg !== null
              ? `${formatNumber(suggestion.weightKg)} kg × ${suggestion.reps}`
              : plural(suggestion.reps, "rep")}
          </p>
          <p className="mt-1 text-muted">{suggestion.reason}</p>
        </section>
      ) : null}
      <section className={card}>
        <h2 className="text-xl font-bold tracking-tight">{name}</h2>
        <fieldset className="mt-4 mb-5">
          <legend className="sr-only">Metric</legend>
          <div className="grid grid-cols-3 gap-1 rounded-control bg-background p-1 sm:inline-grid">
            {METRICS.map((item) => (
              <label key={item.value} className="cursor-pointer">
                <input
                  type="radio"
                  name="metric"
                  value={item.value}
                  checked={item.value === metric}
                  onChange={() => onMetric(item.value)}
                  className="peer sr-only"
                />
                <span className="flex min-h-9 items-center justify-center rounded-chip px-1.5 text-sm font-medium whitespace-nowrap text-muted peer-checked:bg-surface-alt peer-checked:font-semibold peer-checked:text-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink sm:px-3.5 sm:text-base">
                  {item.label}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <LineChart
          // A new series starts with nothing picked.
          key={`${exerciseId}:${metric}`}
          title={metricTitle}
          sessions={visible.map((point) => ({
            date: point.performedAt,
            value: point[metric] ?? 0,
          }))}
          format={(value) => `${formatNumber(value)} kg`}
        />
      </section>
    </div>
  );
}
