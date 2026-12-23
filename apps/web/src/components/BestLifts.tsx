import { formatNumber } from "@griplog/core";
import Link from "next/link";

import { formatSet, formatUtcDate } from "@/lib/format";

import { textLink } from "./ui";

export type Lift = {
  exerciseId: string;
  name: string;
  weightKg: number;
  reps: number;
  oneRepMaxKg: number;
  achievedAt: string;
  workoutId: string;
};

type Props = {
  lifts: readonly Lift[];
  /** Where the workout of a lift opens: the public page or the dashboard. */
  workoutHref: (workoutId: string) => string;
  /** The date column, on screens wide enough for it. */
  dates?: boolean;
  prefetch?: boolean;
};

export function BestLiftsTable({ lifts, workoutHref, dates = false, prefetch }: Props) {
  return (
    <table className="mt-3 w-full border-collapse">
      <caption className="sr-only">Best set for each exercise, by estimated one-rep max</caption>
      <thead>
        <tr className="text-sm text-muted">
          <th scope="col" className="py-2 pr-4 text-left font-normal">
            Exercise
          </th>
          <th scope="col" className="py-2 pr-4 text-left font-normal">
            Best set
          </th>
          <th scope="col" className={`py-2 text-left font-normal ${dates ? "sm:pr-4" : ""}`}>
            Est. 1RM
          </th>
          {dates ? (
            <th scope="col" className="hidden py-2 text-left font-normal sm:table-cell">
              Date
            </th>
          ) : null}
        </tr>
      </thead>
      <tbody>
        {lifts.map((lift) => (
          <tr key={lift.exerciseId} className="border-t border-hairline">
            <th scope="row" className="py-2.5 pr-4 text-left font-semibold">
              {lift.name}
            </th>
            <td className="py-2.5 pr-4 whitespace-nowrap">
              <Link href={workoutHref(lift.workoutId)} prefetch={prefetch} className={textLink}>
                {formatSet(lift)}
              </Link>
            </td>
            <td
              className={`py-2.5 font-semibold whitespace-nowrap text-gold ${dates ? "sm:pr-4" : ""}`}
            >
              {formatNumber(lift.oneRepMaxKg)} kg
            </td>
            {dates ? (
              <td className="hidden py-2.5 whitespace-nowrap text-muted sm:table-cell">
                <time dateTime={lift.achievedAt}>{formatUtcDate(lift.achievedAt)}</time>
              </td>
            ) : null}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
