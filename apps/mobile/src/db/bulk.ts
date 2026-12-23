import type { SQLiteTable } from "drizzle-orm/sqlite-core";

import type { Db } from "./types";

/** Older SQLite builds stop at 999 bound values per statement. */
const MAX_BOUND_VALUES = 900;

/** Many rows in a few statements. On the web every statement is a round trip to a worker. */
export function insertMany<T extends SQLiteTable>(
  tx: Db,
  table: T,
  rows: readonly T["$inferInsert"][],
  run: (rows: T["$inferInsert"][]) => void = (chunk) => tx.insert(table).values(chunk).run(),
): void {
  const first = rows[0];
  if (!first) return;
  const perStatement = Math.max(1, Math.floor(MAX_BOUND_VALUES / Object.keys(first).length));
  for (let start = 0; start < rows.length; start += perStatement) {
    run(rows.slice(start, start + perStatement));
  }
}
