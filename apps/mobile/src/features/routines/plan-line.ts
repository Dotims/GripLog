import type { SetType, TrackingType, WeightUnit } from "@griplog/core";

import { formatTarget } from "@/features/workouts/format-set";

type PlannedSet = Parameters<typeof formatTarget>[0] & { type: SetType };

/** The sets of a routine exercise in words: "2 warm-up sets, 4 sets of 5-8 reps". */
export function planLine(
  sets: readonly PlannedSet[],
  trackingType: TrackingType,
  unit: WeightUnit,
): string {
  const groups: { type: SetType; target: string | null; count: number }[] = [];
  for (const set of sets) {
    const text = formatTarget(set, trackingType, unit);
    const target = text === "-" ? null : text;
    const last = groups.at(-1);
    if (last && last.type === set.type && last.target === target) last.count += 1;
    else groups.push({ type: set.type, target, count: 1 });
  }
  return groups
    .map(({ type, target, count }) => {
      const kind = type === "warmup" ? "warm-up " : type === "dropset" ? "drop " : "";
      return [
        `${count} ${kind}${count === 1 ? "set" : "sets"}`,
        target ? `of ${target}` : null,
        type === "failure" ? "to failure" : null,
      ]
        .filter(Boolean)
        .join(" ");
    })
    .join(", ");
}
