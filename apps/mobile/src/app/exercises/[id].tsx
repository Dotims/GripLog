import {
  formatClock,
  formatNumber,
  RECORD_KINDS,
  setLabel,
  setNumbers,
  suggestNextSession,
  toDisplayWeight,
  type RecordKind,
} from "@griplog/core";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { ChevronRight, Trophy } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";

import { LineChart } from "@/components/charts/LineChart";
import { AppText, Screen, SectionLabel, SegmentedControl } from "@/components/ui";
import { Colors, Spacing, tabular } from "@/constants/theme";
import { animationUrl } from "@/features/exercises/catalogue";
import { ExerciseImage } from "@/features/exercises/ExerciseImage";
import { useExercise, useExerciseHistory, useExerciseRecords } from "@/features/exercises/hooks";
import { MuscleMap } from "@/features/muscles/MuscleMap";
import { PlateBar } from "@/features/plates/PlateBar";
import { describeLoad, plateLoad } from "@/features/plates/plates";
import { musclesWorked } from "@/features/muscles/muscles";
import { groupSessions, sessionScore, toProgressionSessions } from "@/features/exercises/sessions";
import { usePreferences } from "@/features/profile/PreferencesProvider";
import { formatSetValue } from "@/features/workouts/format-set";
import { formatRecordValue, recordLabel } from "@/features/workouts/records";
import { formatRelativeDay, formatShortDate } from "@/lib/dates";

type Tab = "summary" | "history" | "howto";

const TABS = [
  { value: "summary", label: "Summary" },
  { value: "history", label: "History" },
  { value: "howto", label: "How to" },
] as const;

const CHART_SESSIONS = 20;

export default function ExerciseDetailScreen() {
  const router = useRouter();
  const { id: rawId } = useLocalSearchParams<{ id: string }>();
  const id = decodeURIComponent(rawId);
  const { unit } = usePreferences();
  const exercise = useExercise(id);
  const history = useExerciseHistory(id);
  const records = useExerciseRecords(id);
  const [tab, setTab] = useState<Tab>("summary");
  const { width } = useWindowDimensions();

  if (!exercise) {
    return (
      <Screen edges={[]}>
        <AppText color={Colors.muted} style={styles.missing}>
          Exercise not found.
        </AppText>
      </Screen>
    );
  }

  const sessions = groupSessions(history);
  const bestByKind = new Map<RecordKind, number>();
  for (const record of records) {
    bestByKind.set(record.kind, Math.max(bestByKind.get(record.kind) ?? 0, record.value));
  }
  const chartPoints = sessions
    .slice(0, CHART_SESSIONS)
    .reverse()
    .flatMap((session) => {
      const score = sessionScore(session, exercise.trackingType);
      return score === null
        ? []
        : [
            {
              key: session.workoutId,
              value: score,
              label: formatShortDate(new Date(session.startedAt)),
            },
          ];
    });
  const timed =
    exercise.trackingType === "duration" || exercise.trackingType === "distance_duration";
  const formatScore = (value: number) =>
    exercise.trackingType === "weight_reps"
      ? `${formatNumber(toDisplayWeight(value, unit))} ${unit}`
      : timed
        ? formatClock(value)
        : `${value} reps`;
  const suggestion =
    exercise.trackingType === "weight_reps"
      ? suggestNextSession(toProgressionSessions(sessions))
      : null;

  // A barbell lift shows the bar loaded for the suggested weight.
  const nextLoad =
    exercise.equipment === "barbell" && suggestion?.weightKg
      ? plateLoad(toDisplayWeight(suggestion.weightKg, unit), unit)
      : null;

  const facts = [
    ...exercise.primaryMuscles,
    exercise.equipment,
    exercise.isCustom ? "custom" : null,
  ].filter(Boolean);

  return (
    <Screen scroll edges={[]} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ headerTitle: "" }} />

      {/* No picture, no panel: an empty light block on top of the screen says nothing. */}
      {animationUrl(exercise.id) ? (
        <ExerciseImage
          exerciseId={exercise.id}
          trackingType={exercise.trackingType}
          name={exercise.name}
          animated
          variant="hero"
        />
      ) : null}

      <View style={styles.titleBlock}>
        <AppText variant="display" accessibilityRole="header">
          {exercise.name}
        </AppText>
        {facts.length > 0 ? (
          <AppText color={Colors.muted} style={styles.capitalize}>
            {facts.join(" · ")}
          </AppText>
        ) : null}
      </View>

      <SegmentedControl options={TABS} value={tab} onChange={setTab} />

      {tab === "summary" ? (
        <>
          {suggestion && suggestion.kind !== "no_data" ? (
            <View style={styles.section}>
              <SectionLabel>Next session</SectionLabel>
              <View>
                <AppText variant="title">
                  {formatNumber(toDisplayWeight(suggestion.weightKg ?? 0, unit))} {unit} ×{" "}
                  {suggestion.reps}
                </AppText>
                <AppText color={Colors.muted}>{suggestion.reason}</AppText>
              </View>
              {nextLoad ? (
                <View style={styles.bar}>
                  <PlateBar
                    load={nextLoad}
                    unit={unit}
                    height={52}
                    width={width - Spacing.gutter * 2}
                  />
                  <AppText variant="label" color={Colors.muted}>
                    {describeLoad(nextLoad, unit, { bar: true })}
                  </AppText>
                </View>
              ) : null}
            </View>
          ) : null}

          {/* Records are kept for sets with reps; a timed exercise never has any. */}
          {bestByKind.size > 0 || !timed ? (
            <View style={styles.section}>
              <SectionLabel
                right={
                  bestByKind.size > 0 ? (
                    <Trophy color={Colors.gold} size={16} strokeWidth={2.2} />
                  ) : null
                }
              >
                Personal records
              </SectionLabel>
              {bestByKind.size === 0 ? (
                <AppText color={Colors.muted}>
                  Log this exercise once and its records show up here.
                </AppText>
              ) : (
                <View>
                  {RECORD_KINDS.filter((kind) => bestByKind.has(kind)).map((kind, index) => (
                    <View key={kind} style={[styles.record, index > 0 && styles.divider]}>
                      <AppText color={Colors.muted} style={styles.flex}>
                        {recordLabel(kind)}
                      </AppText>
                      <AppText variant="bold" style={tabular}>
                        {formatRecordValue(kind, bestByKind.get(kind) ?? 0, unit)}
                      </AppText>
                    </View>
                  ))}
                </View>
              )}
            </View>
          ) : null}

          {chartPoints.length > 1 ? (
            <View style={styles.section}>
              <SectionLabel>
                {exercise.trackingType === "weight_reps"
                  ? "Estimated 1RM"
                  : timed
                    ? "Longest set"
                    : "Most reps"}
              </SectionLabel>
              <LineChart points={chartPoints} formatValue={formatScore} />
            </View>
          ) : null}
        </>
      ) : null}

      {tab === "history" ? (
        sessions.length === 0 ? (
          <AppText color={Colors.muted}>No sets logged yet.</AppText>
        ) : (
          <View>
            {sessions.map((session, sessionIndex) => {
              const numbers = setNumbers(session.sets);
              return (
                <View
                  key={session.workoutId}
                  style={[styles.session, sessionIndex > 0 && styles.divider]}
                >
                  <Pressable
                    onPress={() => router.push(`/workouts/${session.workoutId}`)}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.sessionHeader, pressed && styles.pressed]}
                  >
                    <AppText variant="bold" numberOfLines={1} style={styles.flex}>
                      {session.workoutTitle}
                    </AppText>
                    <AppText variant="label" color={Colors.muted}>
                      {formatRelativeDay(session.startedAt)}
                    </AppText>
                    <ChevronRight color={Colors.muted} size={16} strokeWidth={2} />
                  </Pressable>
                  {session.sets.map((set, index) => (
                    <View key={set.setId} style={styles.historySet}>
                      <AppText variant="mono" color={Colors.muted} style={styles.setIndex}>
                        {setLabel(set.type, numbers[index] ?? 0)}
                      </AppText>
                      <AppText variant="mono">
                        {formatSetValue(set, exercise.trackingType, unit)}
                      </AppText>
                    </View>
                  ))}
                </View>
              );
            })}
          </View>
        )
      ) : null}

      {tab === "howto" && exercise.primaryMuscles.length > 0 ? (
        <View style={styles.section}>
          <MuscleMap
            muscles={musclesWorked([
              {
                primaryMuscles: exercise.primaryMuscles,
                secondaryMuscles: exercise.secondaryMuscles,
                sets: 1,
              },
            ])}
            height={190}
          />
          <AppText variant="label" color={Colors.muted} align="center">
            Works {exercise.primaryMuscles.join(", ")}
            {exercise.secondaryMuscles.length > 0
              ? `, helped by ${exercise.secondaryMuscles.join(", ")}`
              : ""}
          </AppText>
        </View>
      ) : null}

      {tab === "howto" ? (
        exercise.instructions.length === 0 ? (
          <AppText color={Colors.muted}>No instructions for this exercise.</AppText>
        ) : (
          <View style={styles.section}>
            {exercise.instructions.map((step, index) => (
              <View key={step} style={styles.step}>
                <AppText variant="bold" color={Colors.muted} style={styles.stepNumber}>
                  {index + 1}
                </AppText>
                <AppText style={styles.flex}>{step}</AppText>
              </View>
            ))}
          </View>
        )
      ) : null}

      {tab === "howto" && animationUrl(exercise.id) ? (
        <AppText variant="caption" color={Colors.muted}>
          Animation: ExerciseDB, © Gym visual
        </AppText>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  missing: {
    padding: Spacing.gutter,
  },
  content: {
    gap: Spacing.xl,
  },
  titleBlock: {
    gap: Spacing.xs,
  },
  capitalize: {
    textTransform: "capitalize",
  },
  section: {
    gap: Spacing.md,
  },
  bar: {
    gap: Spacing.sm,
    paddingTop: Spacing.xs,
  },
  record: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: Spacing.md,
    paddingVertical: 10,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: Colors.hairline,
  },
  session: {
    paddingVertical: Spacing.md,
    gap: 2,
  },
  sessionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    minHeight: 32,
  },
  pressed: {
    opacity: 0.6,
  },
  historySet: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  setIndex: {
    width: 22,
  },
  step: {
    flexDirection: "row",
    gap: Spacing.md,
  },
  stepNumber: {
    width: 18,
    ...tabular,
  },
  flex: {
    flex: 1,
  },
});
