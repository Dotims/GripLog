import Storage from "expo-sqlite/kv-store";
import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";

import { isDatabaseInMemory } from "@/db/open-database";

import { activeWorkoutSlice, type ActiveWorkoutState } from "./store";

const memory = new Map<string, string>();

/** The key-value store is a database file too, so a tab without the file keeps this in memory. */
const storage: StateStorage = {
  getItem: (key) => (isDatabaseInMemory() ? (memory.get(key) ?? null) : Storage.getItem(key)),
  setItem: (key, value) =>
    isDatabaseInMemory() ? void memory.set(key, value) : Storage.setItem(key, value),
  removeItem: (key) => (isDatabaseInMemory() ? void memory.delete(key) : Storage.removeItem(key)),
};

/** Hydrates after the app database opens: on the web both share one SQLite worker. */
export const useActiveWorkout = create<ActiveWorkoutState>()(
  persist(activeWorkoutSlice, {
    name: "griplog-active-workout",
    storage: createJSONStorage(() => storage),
    partialize: (state) => ({ workout: state.workout, rest: state.rest }),
    skipHydration: true,
  }),
);
