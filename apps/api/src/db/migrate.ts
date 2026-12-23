import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/postgres-js/migrator";

import { loadEnv } from "../env";
import { createDatabase } from "./client";

// The bundled server sits next to a copy of the folder, so the image sets MIGRATIONS_DIR.
export const MIGRATIONS_FOLDER =
  process.env.MIGRATIONS_DIR ?? new URL("../../drizzle", import.meta.url).pathname;

/** Any fixed number: every server takes the same lock. */
const MIGRATION_LOCK = 7_461_001;

export async function runMigrations(url: string): Promise<void> {
  // One connection, so the lock and the migrations share a session.
  const { db, close } = createDatabase(url, { poolMax: 1 });
  try {
    // Servers that start together would race to apply the same migration; now they queue,
    // and the lock goes when the connection closes.
    await db.execute(sql`select pg_advisory_lock(${MIGRATION_LOCK})`);
    await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  } finally {
    await close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await runMigrations(loadEnv().DATABASE_URL);
  console.log("Migrations applied");
}
