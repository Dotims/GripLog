import { formatDuration, formatNumber, setLabel, setNumbers, type SetType } from "@griplog/core";

export type TableSet = {
  id: string;
  type: string;
  weightKg: number | null;
  reps: number | null;
  rpe: number | null;
  durationSeconds: number | null;
  distanceMeters: number | null;
};

type Measure = "weightKg" | "reps" | "durationSeconds" | "distanceMeters" | "rpe";

const TYPE_NAMES: Record<SetType, string> = {
  normal: "Set",
  warmup: "Warm-up",
  dropset: "Drop set",
  failure: "To failure",
};

type Column = { key: Measure; header: string; format: (value: number) => string; width?: string };

const MEASURES: Column[] = [
  // Weights differ most in length, so this column keeps one width on a phone too.
  {
    key: "weightKg",
    header: "Weight",
    format: (value) => `${formatNumber(value)} kg`,
    width: "min-w-[5.25rem]",
  },
  { key: "reps", header: "Reps", format: (value) => String(value) },
  { key: "durationSeconds", header: "Time", format: formatDuration },
  { key: "distanceMeters", header: "Distance", format: (value) => `${formatNumber(value, 0)} m` },
  { key: "rpe", header: "RPE", format: (value) => String(value) },
];

const cell = "py-2 pr-4 text-left font-normal";
// A floor on wide screens, so the columns line up from one exercise to the next; the last column takes the slack.
const measure = `${cell} whitespace-nowrap sm:min-w-28`;

/** Columns nobody filled in are left out, so a bodyweight exercise does not show an empty weight column. */
export function SetsTable({
  caption,
  sets,
  records,
}: {
  caption: string;
  sets: readonly TableSet[];
  /** Set id to the records that set broke. */
  records?: ReadonlyMap<string, string[]>;
}) {
  const numbers = setNumbers(sets.map((set) => ({ type: set.type as SetType })));
  const measures = MEASURES.filter(({ key }) => sets.some((set) => set[key] !== null));
  const showRecords = sets.some((set) => records?.has(set.id));

  return (
    <table className="w-full border-collapse">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr className="text-sm text-muted">
          <th scope="col" className={`${cell} min-w-10 sm:min-w-14`}>
            Set
          </th>
          {measures.map(({ key, header, width = "" }, index) => (
            <th
              key={key}
              scope="col"
              className={`${measure} ${!showRecords && index === measures.length - 1 ? "w-full" : width}`}
            >
              {header}
            </th>
          ))}
          {showRecords ? (
            <th scope="col" className={`${cell} w-full`}>
              Record
            </th>
          ) : null}
        </tr>
      </thead>
      <tbody>
        {sets.map((set, index) => {
          const type = set.type as SetType;
          return (
            <tr key={set.id} className="border-t border-hairline">
              <th scope="row" className={`${cell} font-semibold`}>
                <span aria-hidden="true">{setLabel(type, numbers[index] ?? 0)}</span>
                <span className="sr-only">
                  {type === "normal" ? `Set ${numbers[index] ?? 0}` : TYPE_NAMES[type]}
                </span>
              </th>
              {measures.map(({ key, format }) => (
                <td key={key} className={measure}>
                  {set[key] !== null ? format(set[key]) : ""}
                </td>
              ))}
              {showRecords ? (
                <td className={`${cell} text-gold`}>{records?.get(set.id)?.join(", ") ?? ""}</td>
              ) : null}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
