import { scalePoints, toPath } from "@/lib/chart";

type LineChartProps = {
  /** What is measured, e.g. "Estimated 1RM"; names the chart for assistive tech. */
  title: string;
  values: number[];
  labels: string[];
  format: (value: number) => string;
};

const WIDTH = 640;
const HEIGHT = 220;

const percent = (part: number, whole: number) => `${((part / whole) * 100).toFixed(2)}%`;

export function LineChart({ title, values, labels, format }: LineChartProps) {
  if (values.length === 0) return <p className="text-muted">Nothing logged for this metric yet.</p>;
  const points = scalePoints(values, WIDTH, HEIGHT, 24);
  const last = points.at(-1)!;
  const lastValue = format(values.at(-1)!);
  const summary =
    values.length === 1
      ? `${title}: ${lastValue} on ${labels[0]}.`
      : `${title} over ${values.length} sessions, from ${format(values[0]!)} on ${labels[0]} to ${lastValue} on ${labels.at(-1)}.`;
  // The label sits on the side the line does not arrive from, so the two never cross.
  const falling = points.length > 1 && points.at(-2)!.y < last.y;
  const dot = { left: percent(last.x, WIDTH), top: percent(last.y, HEIGHT) };
  const label = {
    ...(points.length === 1 ? { left: dot.left } : { right: percent(WIDTH - last.x, WIDTH) }),
    ...(falling ? { top: dot.top } : { bottom: percent(HEIGHT - last.y, HEIGHT) }),
  };

  return (
    <figure>
      {/* The drawing stretches with its box; the dot and the label keep their size, so they are HTML on top. */}
      <div className="relative h-44 sm:h-56">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={summary}
          className="size-full"
        >
          {[0.25, 0.5, 0.75].map((fraction) => (
            <line
              key={fraction}
              x1={0}
              x2={WIDTH}
              y1={HEIGHT * fraction}
              y2={HEIGHT * fraction}
              vectorEffect="non-scaling-stroke"
              className="stroke-hairline"
            />
          ))}
          <path
            d={toPath(points)}
            fill="none"
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            className="stroke-accent"
          />
          {points.map((point, index) => (
            <circle key={index} cx={point.x} cy={point.y} r={10} fill="transparent">
              <title>{`${labels[index]}: ${format(values[index]!)}`}</title>
            </circle>
          ))}
        </svg>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent"
          style={dot}
        />
        <span
          aria-hidden="true"
          data-testid="chart-latest"
          className={`pointer-events-none absolute text-sm font-bold whitespace-nowrap ${points.length === 1 ? "-translate-x-1/2" : ""} ${falling ? "translate-y-2.5" : "-translate-y-2.5"}`}
          style={label}
        >
          {lastValue}
        </span>
      </div>
      <figcaption className="mt-2 flex justify-between text-sm text-muted">
        <span>{labels[0]}</span>
        {labels.length > 1 ? <span>{labels.at(-1)}</span> : null}
      </figcaption>
      <table className="sr-only">
        <caption>{title} by session</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">{title}</th>
          </tr>
        </thead>
        <tbody>
          {values.map((value, index) => (
            <tr key={index}>
              <td>{labels[index]}</td>
              <td>{format(value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
