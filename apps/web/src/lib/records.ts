import { formatNumber, RECORD_LABELS, type PublicWorkout } from "@griplog/core";

import { plural } from "./format";

type PublicRecord = PublicWorkout["records"][number];

export function formatRecordValue(record: Pick<PublicRecord, "kind" | "value">): string {
  return record.kind === "reps" ? plural(record.value, "rep") : `${formatNumber(record.value)} kg`;
}

/** Set id to the names of the records that set broke, for the marker column of the sets table. */
export function recordsBySet(records: readonly PublicRecord[]): Map<string, string[]> {
  const bySet = new Map<string, string[]>();
  for (const record of records) {
    bySet.set(record.setId, [...(bySet.get(record.setId) ?? []), RECORD_LABELS[record.kind]]);
  }
  return bySet;
}
