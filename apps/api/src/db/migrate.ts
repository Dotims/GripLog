import { migrate } from "drizzle-orm/postgres-js/migrator";

import { loadEnv } from "../env";
import { createDatabase } from "./client";

// The bundled server sits next to a copy of the folder, so the image sets MIGRATIONS_DIR.
export const MIGRATIONS_FOLDER =
  process.env.MIGRATIONS_DIR ?? new URL("../../drizzle", import.meta.url).pathname;

export async function runMigrations(url: string): Promise<void> {
  const { db, close } = createDatabase(url);
  try {
    await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  } finally {
    await close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await runMigrations(loadEnv().DATABASE_URL);
  console.log("Migrations applied");
}
