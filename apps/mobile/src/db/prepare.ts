import { migrate } from "drizzle-orm/expo-sqlite/migrator";
import { Platform } from "react-native";

import { IS_DEMO_BUILD, seedDemo } from "@/features/demo/seed-demo";
import { catalogue, CATALOGUE_VERSION } from "@/features/exercises/catalogue";
import { seedCatalogue } from "@/features/exercises/repository";
import { ensureProfile } from "@/features/profile/repository";

import migrations from "../../drizzle/migrations";
import { openAppDatabase } from "./client";
import type { Db } from "./types";

let preparing: Promise<Db> | null = null;

/** Once per launch; later calls share the promise. */
export function prepareDatabase(): Promise<Db> {
  preparing ??= (async () => {
    const db = await openAppDatabase();
    await migrate(db, migrations);
    ensureProfile(db);
    // The writes below block the thread: give the browser a frame to paint the loading screen.
    if (Platform.OS === "web") await new Promise((resolve) => setTimeout(resolve, 50));
    seedCatalogue(db, catalogue, CATALOGUE_VERSION);
    if (IS_DEMO_BUILD) seedDemo(db);
    return db;
  })();
  return preparing;
}
