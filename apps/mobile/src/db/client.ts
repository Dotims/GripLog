import { drizzle, type ExpoSQLiteDatabase } from "drizzle-orm/expo-sqlite";
import { openDatabaseAsync } from "expo-sqlite";
import { Platform } from "react-native";

import { IS_DEMO_BUILD } from "@/features/demo/seed-demo";

import { openDatabase } from "./open-database";
import * as schema from "./schema";

const DATABASE_NAME = "griplog.db";

export type AppDatabase = ExpoSQLiteDatabase<typeof schema>;

// The change listener is what lets useLiveQuery hear about writes.
const open = (name: string) => openDatabaseAsync(name, { enableChangeListener: true });

/** Async: on the web SQLite loads as WebAssembly in a worker. */
export async function openAppDatabase(): Promise<AppDatabase> {
  const sqlite = await openDatabase({
    file: () => open(DATABASE_NAME),
    // The demo's log is made up, so a second tab can start its own. A real log must not look empty.
    memory: Platform.OS === "web" && IS_DEMO_BUILD ? () => open(":memory:") : undefined,
    attempts: Platform.OS === "web" ? 10 : 1,
    waitMs: 300,
  });
  sqlite.execSync("PRAGMA foreign_keys = ON;");
  return drizzle(sqlite, { schema });
}
