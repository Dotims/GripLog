"use client";

import { useState, type PointerEvent } from "react";

import { nearestIndex, niceTicks, recordFlags, scaleTime, toPath } from "@/lib/chart";

export type ChartSession = { date: string; value: number };

type LineChartProps = {
  /** What is measured, e.g. "Estimated 1RM"; names the chart for assistive tech. */
  title: string;
  sessions: readonly ChartSession[];
  /** Value with its unit, e.g. "112.5 kg". Shows one decimal at most. */
  format: (value: number) => string;
};

// The drawing's own units; the box it is stretched into decides the real size.
const WIDTH = 640;
const HEIGHT = 240;
const PAD_X = 12;
const PAD_Y = 14;
/** The finest step a label with one decimal shows without rounding. */
const MIN_STEP = 0.5;
const DAY_MS = 24 * 60 * 60 * 1000;

const fullDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});
const dayAndMonth = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const monthAndYear = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric" });

const percent = (part: number, whole: number) => `${((part / whole) * 100).toFixed(2)}%`;

const dot =
  "pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface";

/** Dates at even steps along the axis: both ends always, the same label never twice. */
function dateTicks(first: number, last: number) {
  // Past about ten months the year says more than the day of the month.
  const formatter = last - first > 300 * DAY_MS ? monthAndYear : dayAndMonth;
  const steps = first === last ? [0.5] : [0, 1 / 3, 2 / 3, 1];
  const ticks: { at: number; label: string }[] = [];
  for (const at of steps) {
    const label = formatter.format(first + (last - first) * at);
    if (ticks.at(-1)?.label !== label) ticks.push({ at, label });
  }
  return ticks;
}

export function LineChart({ title, sessions, format }: LineChartProps) {
  const [pointed, setPointed] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);

  if (sessions.length === 0) {
    return <p className="text-muted">Nothing logged for this metric yet.</p>;
  }

  const ordered = [...sessions].sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
  const values = ordered.map((session) => session.value);
  const times = ordered.map((session) => Date.parse(session.date));
  const last = ordered.length - 1;

  const ticks = niceTicks(Math.min(...values), Math.max(...values), MIN_STEP);
  const low = ticks[0]!;
  const high = ticks.at(-1)!;
  const yOf = (value: number) => PAD_Y + (1 - (value - low) / (high - low)) * (HEIGHT - PAD_Y * 2);
  const xs = scaleTime(times, PAD_X, WIDTH - PAD_X);
  const ys = values.map(yOf);
  const records = recordFlags(values);
  const recordCount = records.filter(Boolean).length;

  const dateOf = (index: number) => fullDate.format(times[index]!);
  const describe = (index: number) =>
    `${dateOf(index)}: ${format(values[index]!)}${records[index] ? ", personal record" : ""}`;
  const summary =
    last === 0
      ? `${title}: ${format(values[0]!)} on ${dateOf(0)}.`
      : `${title} over ${ordered.length} sessions, from ${format(values[0]!)} on ${dateOf(0)} to ${format(values[last]!)} on ${dateOf(last)}.${recordCount > 0 ? ` ${recordCount} of them set a personal record.` : ""}`;

  // Whichever acted last wins: the keyboard clears what the pointer left, and a moving pointer leads.
  const active = pointed ?? focused;
  // Either index may be left from a longer series, so it is kept inside this one.
  const shown = Math.min(active ?? last, last);
  const at = { left: percent(xs[shown]!, WIDTH), top: percent(ys[shown]!, HEIGHT) };
  const tickLabels = ticks.map(format);

  const point = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    setPointed(nearestIndex(xs, ((event.clientX - box.left) / box.width) * WIDTH));
  };

  return (
    <figure>
      {/* The session under the pointer or the keyboard; the latest one when neither is on the chart. */}
      <div aria-hidden="true" data-testid="chart-reading">
        <p className="text-2xl font-bold tracking-tight">{format(values[shown]!)}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-muted">
          <span>{dateOf(shown)}</span>
          {records[shown] ? (
            <span className="flex items-center gap-1.5 text-ink">
              <span className="size-2 rounded-full bg-gold" />
              Personal record
            </span>
          ) : null}
        </p>
      </div>
      <div className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-2.5">
        <div aria-hidden="true" data-axis="y" className="relative text-xs text-muted">
          {/* Never seen: it keeps the column as wide as its longest label. */}
          <span className="invisible block whitespace-nowrap">
            {tickLabels.reduce((widest, label) => (label.length > widest.length ? label : widest))}
          </span>
          {ticks.map((tick, index) => (
            <span
              key={tick}
              className="absolute right-0 -translate-y-1/2 whitespace-nowrap"
              style={{ top: percent(yOf(tick), HEIGHT) }}
            >
              {tickLabels[index]}
            </span>
          ))}
        </div>
        {/* The drawing stretches with its box; dots keep their size, so they are HTML on top of it. */}
        <div
          data-testid="chart-plot"
          className="relative h-48 touch-pan-y sm:h-60"
          onPointerMove={point}
          onPointerDown={point}
          onPointerLeave={(event) => {
            // A lifted finger leaves its reading up; a mouse that has gone takes it away.
            if (event.pointerType === "mouse") setPointed(null);
          }}
        >
          <svg
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            preserveAspectRatio="none"
            role="img"
            aria-label={summary}
            className="size-full"
          >
            {ticks.map((tick) => (
              <line
                key={tick}
                x1={0}
                x2={WIDTH}
                y1={yOf(tick)}
                y2={yOf(tick)}
                vectorEffect="non-scaling-stroke"
                className="stroke-hairline"
              />
            ))}
            <path
              d={toPath(xs.map((x, index) => ({ x, y: ys[index]! })))}
              fill="none"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              className="stroke-accent"
            />
          </svg>
          {active !== null ? (
            <span
              aria-hidden="true"
              data-testid="chart-crosshair"
              className="pointer-events-none absolute inset-y-0 w-px -translate-x-1/2 bg-muted/60"
              style={{ left: at.left }}
            />
          ) : null}
          {records.map((record, index) =>
            record ? (
              <span
                key={index}
                aria-hidden="true"
                data-testid="chart-record"
                className={`${dot} size-3 bg-gold`}
                style={{ left: percent(xs[index]!, WIDTH), top: percent(ys[index]!, HEIGHT) }}
              />
            ) : null,
          )}
          <span
            aria-hidden="true"
            data-testid="chart-point"
            className={`${dot} size-3.5 transition-[left,top] duration-150 ease-out ${records[shown] ? "bg-gold" : "bg-accent"}`}
            style={at}
          />
          {last > 0 ? (
            <>
              {/* Arrow keys walk the sessions, and a screen reader hears each one as the slider's value. */}
              <input
                type="range"
                min={0}
                max={last}
                step={1}
                value={Math.min(focused ?? last, last)}
                aria-label={`${title}, session by session`}
                aria-valuetext={describe(Math.min(focused ?? last, last))}
                onChange={(event) => {
                  setPointed(null);
                  setFocused(Number(event.target.value));
                }}
                onFocus={() => {
                  setPointed(null);
                  setFocused((index) => index ?? last);
                }}
                onBlur={() => setFocused(null)}
                className="peer pointer-events-none absolute inset-0 size-full opacity-0"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -inset-1 rounded-chip peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink"
              />
            </>
          ) : null}
        </div>
        <div
          aria-hidden="true"
          data-axis="x"
          className="relative col-start-2 mt-2 h-4 text-xs text-muted"
        >
          {dateTicks(times[0]!, times[last]!).map((tick) => (
            <span
              key={tick.at}
              className={`absolute whitespace-nowrap ${tick.at === 0 ? "" : tick.at === 1 ? "-translate-x-full" : "-translate-x-1/2"} ${tick.at > 0 && tick.at < 0.5 ? "hidden sm:block" : ""} ${tick.at > 0.5 && tick.at < 1 ? "hidden sm:block" : ""}`}
              style={{ left: percent(PAD_X + tick.at * (WIDTH - PAD_X * 2), WIDTH) }}
            >
              {tick.label}
            </span>
          ))}
        </div>
      </div>
      {/* The wrapper is what hides it: a table grows past any size it is given and would stretch the page. */}
      <div className="sr-only">
        <table>
          <caption>{title} by session</caption>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">{title}</th>
              <th scope="col">Personal record</th>
            </tr>
          </thead>
          <tbody>
            {ordered.map((session, index) => (
              <tr key={index}>
                <td>{dateOf(index)}</td>
                <td>{format(session.value)}</td>
                <td>{records[index] ? "Yes" : "No"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {recordCount > 0 ? (
        <figcaption className="mt-4 flex items-center gap-2 text-sm text-muted">
          <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-gold" />
          Sessions that set a personal record
        </figcaption>
      ) : null}
    </figure>
  );
}
