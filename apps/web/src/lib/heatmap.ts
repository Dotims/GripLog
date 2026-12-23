import type { PublicProfile } from "@griplog/core";

const DAY_MS = 86_400_000;
const month = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" });

export type HeatmapCell = { date: string; workouts: number };

export type HeatmapGrid = {
  /** Oldest day first; the API starts on a Monday, so every seven cells are one column. */
  cells: HeatmapCell[];
  weeks: number;
  /** Month names for the columns where a month begins. */
  months: { column: number; label: string }[];
  trainingDays: number;
};

/** Expands the sparse list of training days into every day of the range, in UTC. */
export function buildHeatmap(heatmap: PublicProfile["heatmap"]): HeatmapGrid {
  const counts = new Map(heatmap.days.map((day) => [day.date, day.workouts]));
  const start = Date.parse(`${heatmap.from}T00:00:00Z`);
  const end = Date.parse(`${heatmap.to}T00:00:00Z`);
  const cells: HeatmapCell[] = [];
  const months: HeatmapGrid["months"] = [];

  for (let time = start, index = 0; time <= end; time += DAY_MS, index += 1) {
    const day = new Date(time);
    const date = day.toISOString().slice(0, 10);
    cells.push({ date, workouts: counts.get(date) ?? 0 });
    const column = Math.floor(index / 7) + 1;
    if (day.getUTCDate() === 1 && months.at(-1)?.column !== column) {
      months.push({ column, label: month.format(day) });
    }
  }

  return {
    cells,
    weeks: Math.ceil(cells.length / 7),
    months,
    trainingDays: cells.filter((cell) => cell.workouts > 0).length,
  };
}
