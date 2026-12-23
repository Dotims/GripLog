import type { PublicProfile } from "@griplog/core";

import { plural } from "@/lib/format";
import { buildHeatmap } from "@/lib/heatmap";

const LEVELS = ["bg-heat-rest", "bg-heat-once", "bg-heat-more"] as const;
const level = (workouts: number) => LEVELS[Math.min(workouts, 2)]!;

// Rows run Monday to Sunday; every other one is named, which is enough to read the rest.
const WEEKDAYS = ["Mon", "", "Wed", "", "Fri", "", ""];

const LEGEND = [
  { label: "Rest", workouts: 0 },
  { label: "One workout", workouts: 1 },
  { label: "Two or more", workouts: 2 },
];

export function Heatmap({ heatmap }: { heatmap: PublicProfile["heatmap"] }) {
  const grid = buildHeatmap(heatmap);
  const columns = { gridTemplateColumns: `repeat(${grid.weeks}, minmax(0, 1fr))` };
  const summary = `${plural(grid.trainingDays, "training day")} in the last ${plural(grid.weeks, "week")}`;

  return (
    <div className="max-w-xl">
      <div aria-hidden="true" className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-1.5">
        <div className="col-start-2 grid h-4 gap-[3px] text-xs text-muted" style={columns}>
          {grid.months.map((month) => (
            <span
              key={month.column}
              className="whitespace-nowrap"
              style={{ gridColumnStart: month.column }}
            >
              {month.label}
            </span>
          ))}
        </div>
        <div className="grid grid-rows-7 gap-[3px] text-xs leading-none text-muted">
          {WEEKDAYS.map((day, row) => (
            <span key={row} className="flex items-center">
              {day}
            </span>
          ))}
        </div>
        <div className="grid grid-flow-col grid-rows-7 gap-[3px]" style={columns}>
          {grid.cells.map((cell) => (
            <span
              key={cell.date}
              title={`${cell.date}: ${cell.workouts === 0 ? "rest" : plural(cell.workouts, "workout")}`}
              className={`aspect-square rounded-cell ${level(cell.workouts)}`}
            />
          ))}
        </div>
      </div>
      <p className="mt-4">{summary}.</p>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
        {LEGEND.map((item) => (
          <li key={item.label} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={`size-3 rounded-cell ${level(item.workouts)}`} />
            {item.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
