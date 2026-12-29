import { Component, createContext, Suspense, use, type ReactNode } from "react";
import { Platform, StyleSheet, View } from "react-native";

import { LoadingMark } from "@/components/LoadingMark";
import { AppText } from "@/components/ui";
import { Colors, Spacing } from "@/constants/theme";
import { IS_DEMO_BUILD } from "@/features/demo/seed-demo";

import { isolating } from "./browser-isolation";
import { canRunDatabase } from "./browser-support";
import { isOpenInAnotherTab } from "./open-database";
import { prepareDatabase } from "./prepare";
import type { Db } from "./types";

const DatabaseContext = createContext<Db | null>(null);

function ReadyDatabase({ children }: { children: ReactNode }) {
  // Suspends until migrations and seeding finish, behind the splash screen.
  const db = use(prepareDatabase());
  return <DatabaseContext value={db}>{children}</DatabaseContext>;
}

class DatabaseErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  override state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  override render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    if (isOpenInAnotherTab(error)) {
      return (
        <View style={styles.error}>
          <AppText variant="title">GripLog is open in another tab</AppText>
          <AppText color={Colors.muted}>
            Your training log can be open in one tab at a time. Close the other one, then reload
            this page.
          </AppText>
        </View>
      );
    }
    return (
      <View style={styles.error}>
        <AppText variant="title">Database error</AppText>
        <AppText color={Colors.muted}>{error.message}</AppText>
      </View>
    );
  }
}

/** Phones keep the splash screen up meanwhile; a browser has none, and a blank page reads as broken. */
function Preparing() {
  if (Platform.OS !== "web") return null;
  return (
    <View style={styles.preparing}>
      <LoadingMark />
      <AppText variant="title" style={styles.name}>
        GripLog
      </AppText>
      <AppText color={Colors.muted}>
        {IS_DEMO_BUILD ? "Setting up a year of sample training…" : "Opening your training log…"}
      </AppText>
    </View>
  );
}

/** Said up front: without this the page would sit on its loading text for good. */
function UnsupportedBrowser() {
  return (
    <View style={styles.error}>
      <AppText variant="title">This browser cannot run the preview</AppText>
      <AppText color={Colors.muted}>
        GripLog keeps its data in SQLite, here inside the browser. That works in Chrome, Edge and
        Firefox. Safari, and every browser on an iPhone or iPad, cannot run it yet.
      </AppText>
    </View>
  );
}

export function DatabaseProvider({ children }: { children: ReactNode }) {
  if (Platform.OS === "web" && !canRunDatabase()) {
    // On a file host the page isolates itself and loads again: not a verdict on the browser yet.
    return isolating() ? <Preparing /> : <UnsupportedBrowser />;
  }
  return (
    <DatabaseErrorBoundary>
      <Suspense fallback={<Preparing />}>
        <ReadyDatabase>{children}</ReadyDatabase>
      </Suspense>
    </DatabaseErrorBoundary>
  );
}

export function useDatabase(): Db {
  const database = use(DatabaseContext);
  if (!database) throw new Error("useDatabase must be used inside <DatabaseProvider>");
  return database;
}

const styles = StyleSheet.create({
  preparing: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.xs,
    backgroundColor: Colors.background,
  },
  name: {
    marginTop: Spacing.md,
  },
  error: {
    flex: 1,
    justifyContent: "center",
    gap: Spacing.sm,
    padding: Spacing.xl,
    backgroundColor: Colors.background,
  },
});
