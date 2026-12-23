import { formatNumber, HevyImportError, parseHevyCsv } from "@griplog/core";
import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import { useRouter } from "expo-router";
import { FileUp, X } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

import {
  AppText,
  Button,
  Figures,
  IconButton,
  Screen,
  ScreenHeader,
  SectionLabel,
} from "@/components/ui";
import { Colors, Spacing } from "@/constants/theme";
import { useDatabase } from "@/db/DatabaseProvider";
import { useSession } from "@/features/account/SessionProvider";
import {
  planHevyImport,
  runHevyImport,
  type HevyImportPlan,
  type HevyImportResult,
} from "@/features/import/hevy-import";
import { importNamespace } from "@/features/import/namespace";

type Step =
  | { kind: "pick" }
  | { kind: "review"; plan: HevyImportPlan; fileName: string }
  | { kind: "importing" }
  | { kind: "done"; result: HevyImportResult }
  | { kind: "error"; message: string };

async function readPickedFile(asset: DocumentPicker.DocumentPickerAsset): Promise<string> {
  if (Platform.OS === "web" && asset.file) return asset.file.text();
  return new File(asset.uri).text();
}

export default function ImportScreen() {
  const router = useRouter();
  const db = useDatabase();
  const { user } = useSession();
  const [step, setStep] = useState<Step>({ kind: "pick" });
  const [reading, setReading] = useState(false);
  const userId = user?.id ?? null;

  useEffect(() => {
    void importNamespace(db, userId);
  }, [db, userId]);

  const pick = async () => {
    if (reading) return;
    const result = await DocumentPicker.getDocumentAsync({
      type: ["text/csv", "text/comma-separated-values", "text/plain", "application/vnd.ms-excel"],
      // Android: read the content:// URI directly; Expo Go cannot read the picker's cache copy.
      copyToCacheDirectory: Platform.OS !== "android",
    });
    const asset = result.canceled ? null : result.assets[0];
    if (!asset) return;
    setReading(true);
    try {
      const workouts = parseHevyCsv(await readPickedFile(asset));
      if (workouts.length === 0) throw new HevyImportError("The file has no workouts in it.");
      const namespace = await importNamespace(db, userId);
      setStep({
        kind: "review",
        plan: planHevyImport(db, workouts, namespace),
        fileName: asset.name,
      });
    } catch (error) {
      setStep({ kind: "error", message: error instanceof Error ? error.message : String(error) });
    } finally {
      setReading(false);
    }
  };

  const run = (plan: HevyImportPlan) => {
    setStep({ kind: "importing" });
    // Let the spinner paint before the synchronous transaction blocks the JS thread.
    setTimeout(() => {
      try {
        setStep({ kind: "done", result: runHevyImport(db, plan) });
      } catch (error) {
        setStep({ kind: "error", message: error instanceof Error ? error.message : String(error) });
      }
    }, 50);
  };

  return (
    <Screen scroll sheet contentContainerStyle={styles.content}>
      <ScreenHeader
        title="Import from Hevy"
        right={<IconButton icon={X} label="Close" onPress={() => router.back()} />}
      />

      {step.kind === "pick" || step.kind === "error" ? (
        <>
          <AppText color={Colors.muted}>
            In Hevy open Profile, Settings, Export &amp; Import Data, then Export Workouts. Pick the
            CSV file here. Workouts you imported before are skipped, so running it again is safe.
          </AppText>
          {step.kind === "error" ? (
            <View style={styles.message} accessibilityRole="alert">
              <AppText variant="bold" color={Colors.error}>
                Could not read the file
              </AppText>
              <AppText>{step.message}</AppText>
            </View>
          ) : null}
          <Button
            label="Choose CSV file"
            icon={FileUp}
            size="lg"
            loading={reading}
            onPress={pick}
            testID="choose-csv"
          />
        </>
      ) : null}

      {step.kind === "review" ? (
        <Animated.View entering={FadeIn} style={styles.stack}>
          <View style={styles.message}>
            <AppText variant="label" color={Colors.muted}>
              {step.fileName}
            </AppText>
            <Figures
              items={[
                {
                  label: step.plan.workouts.length === 1 ? "Workout" : "Workouts",
                  value: formatNumber(step.plan.workouts.length, 0),
                },
                { label: "Sets", value: formatNumber(step.plan.setCount, 0) },
                { label: "Already in", value: formatNumber(step.plan.duplicates, 0) },
              ]}
            />
          </View>
          {step.plan.skippedSets > 0 ? (
            <AppText color={Colors.muted}>
              {step.plan.skippedSets} {step.plan.skippedSets === 1 ? "set has" : "sets have"}{" "}
              impossible values (over 2 000 kg or 1 000 reps) and will be left out.
            </AppText>
          ) : null}

          <View style={styles.message}>
            <SectionLabel>{`Exercises · ${step.plan.matches.length}`}</SectionLabel>
            <View>
              {step.plan.matches.map((match, index) => (
                <View key={match.title} style={[styles.match, index > 0 && styles.divider]}>
                  <AppText style={styles.flex} numberOfLines={1}>
                    {match.title}
                  </AppText>
                  {/* A new exercise is the one worth noticing, so it is the brighter of the two. */}
                  <AppText variant="label" color={match.exerciseId ? Colors.muted : Colors.text}>
                    {match.exerciseId ? "matched" : "new custom"}
                  </AppText>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.actions}>
            <Button
              label={`Import ${formatNumber(step.plan.workouts.length, 0)} ${step.plan.workouts.length === 1 ? "workout" : "workouts"}`}
              size="lg"
              disabled={step.plan.workouts.length === 0}
              onPress={() => run(step.plan)}
              testID="run-import"
            />
            <Button
              label="Pick another file"
              variant="ghost"
              onPress={() => setStep({ kind: "pick" })}
            />
          </View>
        </Animated.View>
      ) : null}

      {step.kind === "importing" ? (
        <Button label="Importing" loading onPress={() => {}} size="lg" />
      ) : null}

      {step.kind === "done" ? (
        <Animated.View entering={FadeIn} style={styles.stack}>
          <View style={styles.message} accessibilityRole="alert">
            <AppText variant="title">Imported</AppText>
            <AppText color={Colors.muted}>
              {formatNumber(step.result.workouts, 0)}{" "}
              {step.result.workouts === 1 ? "workout" : "workouts"} and{" "}
              {formatNumber(step.result.sets, 0)} {step.result.sets === 1 ? "set" : "sets"}
              {step.result.createdExercises > 0
                ? `, plus ${step.result.createdExercises} custom ${step.result.createdExercises === 1 ? "exercise" : "exercises"} for names the catalogue does not have.`
                : "."}
            </AppText>
          </View>
          <Button label="See my workouts" size="lg" onPress={() => router.dismissTo("/")} />
        </Animated.View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: Spacing.xl,
  },
  stack: {
    gap: Spacing.xl,
  },
  message: {
    gap: Spacing.sm,
  },
  match: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    minHeight: 40,
    paddingVertical: Spacing.sm,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: Colors.hairline,
  },
  flex: {
    flex: 1,
  },
  actions: {
    gap: Spacing.sm,
  },
});
