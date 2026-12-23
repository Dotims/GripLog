export type ChartPoint = { x: number; y: number };

const STEPS = [1, 2, 2.5, 5, 10];

/** Round axis values that cover the data: about four steps, none closer than `minStep`. */
export function niceTicks(min: number, max: number, minStep = 0): number[] {
  let low = min;
  let high = max;
  if (low === high) {
    const pad = low === 0 ? 1 : Math.abs(low) * 0.1;
    low -= pad;
    high += pad;
  }
  const raw = Math.max((high - low) / 4, minStep);
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = STEPS.map((size) => size * magnitude).find((size) => size >= raw) ?? 10 * magnitude;
  // Data that starts at zero or above never gets a tick below zero.
  const first = Math.max(Math.floor(low / step) * step, min >= 0 ? 0 : -Infinity);
  const count = Math.ceil((high - first) / step - 1e-9);
  // Multiplied, not added up, so 0.1 + 0.2 never shows on an axis.
  return Array.from({ length: count + 1 }, (_, index) => Number((first + index * step).toFixed(6)));
}

/** Positions between `from` and `to` on a time axis: gaps between sessions keep their proportions. */
export function scaleTime(times: readonly number[], from: number, to: number): number[] {
  const first = times[0] ?? 0;
  const span = (times.at(-1) ?? first) - first;
  return times.map((time) =>
    span === 0 ? (from + to) / 2 : from + ((time - first) / span) * (to - from),
  );
}

/** True where a session beat every one before it. The first session has nothing to beat. */
export function recordFlags(values: readonly number[]): boolean[] {
  let best = -Infinity;
  return values.map((value, index) => {
    const record = index > 0 && value > best;
    best = Math.max(best, value);
    return record;
  });
}

/** Index of the position closest to the target, the earlier one on a tie. */
export function nearestIndex(positions: readonly number[], target: number): number {
  let nearest = 0;
  positions.forEach((position, index) => {
    if (Math.abs(position - target) < Math.abs(positions[nearest]! - target)) nearest = index;
  });
  return nearest;
}

export function toPath(points: readonly ChartPoint[]): string {
  return points
    .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");
}
