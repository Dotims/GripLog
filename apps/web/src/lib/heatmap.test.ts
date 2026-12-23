import { describe, expect, it } from "vitest";

import { buildHeatmap } from "./heatmap";

describe("buildHeatmap", () => {
  const grid = buildHeatmap({
    from: "2026-09-21",
    to: "2026-10-14",
    days: [
      { date: "2026-09-21", workouts: 1 },
      { date: "2026-10-01", workouts: 2 },
      { date: "2026-10-14", workouts: 1 },
    ],
  });

  it("lists every day of the range, oldest first, with its workout count", () => {
    expect(grid.cells).toHaveLength(24);
    expect(grid.cells[0]).toEqual({ date: "2026-09-21", workouts: 1 });
    expect(grid.cells[1]).toEqual({ date: "2026-09-22", workouts: 0 });
    expect(grid.cells.at(-1)).toEqual({ date: "2026-10-14", workouts: 1 });
  });

  it("counts a partial last week as a column", () => {
    expect(grid.weeks).toBe(4);
  });

  it("labels the column in which a month begins", () => {
    expect(grid.months).toEqual([{ column: 2, label: "Oct" }]);
  });

  it("counts days, not workouts", () => {
    expect(grid.trainingDays).toBe(3);
  });

  it("handles a range without training", () => {
    const empty = buildHeatmap({ from: "2026-10-12", to: "2026-10-12", days: [] });
    expect(empty).toMatchObject({ weeks: 1, trainingDays: 0, months: [] });
  });
});
