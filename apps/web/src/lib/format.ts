import { formatDuration, formatNumber } from "@griplog/core";

const dayAndTime = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

// Public pages render on the server, so their dates are pinned to UTC instead of the server's zone.
const utcDate = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const utcMonth = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const utcShortMonth = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" });

export function formatDay(iso: string): string {
  return dayAndTime.format(new Date(iso));
}

export function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function formatUtcDate(iso: string): string {
  return utcDate.format(new Date(iso));
}

export function formatUtcMonth(iso: string): string {
  return utcMonth.format(new Date(iso));
}

export function formatUtcShortMonth(iso: string): string {
  return utcShortMonth.format(new Date(iso));
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${formatNumber(count, 0)} ${count === 1 ? one : many}`;
}

/** A sum of many sets, so whole kilograms: "8 420 kg". */
export function formatVolume(kg: number): string {
  return `${formatNumber(kg, 0)} kg`;
}

/** "52m", "8 420 kg", "18 sets": the facts under a workout title, in reading order. */
export function workoutFacts(workout: {
  durationSeconds: number;
  volumeKg: number;
  setCount: number;
}): string[] {
  return [
    formatDuration(workout.durationSeconds),
    formatVolume(workout.volumeKg),
    plural(workout.setCount, "set"),
  ];
}

/** Facts on one line of plain text, for places without markup: descriptions and generated images. */
export function factsLine(facts: readonly string[]): string {
  return facts.join(" · ");
}

export function formatSet(set: { weightKg: number | null; reps: number | null }): string {
  const reps = set.reps ?? 0;
  return set.weightKg !== null ? `${formatNumber(set.weightKg)} kg × ${reps}` : plural(reps, "rep");
}
