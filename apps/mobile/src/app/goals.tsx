import { bestOneRepMax, fromDisplayWeight, toDisplayWeight, WEEKS_PER_FREEZE } from "@griplog/core";
import { Minus, Plus } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import {
  AppText,
  Button,
  IconButton,
  KeyboardToolbar,
  NumberInput,
  Screen,
  SectionLabel,
} from "@/components/ui";
import { Colors, Radii, Spacing, tabular } from "@/constants/theme";
import { ExerciseImage } from "@/features/exercises/ExerciseImage";
import { useExerciseHistory, useExercises, useExerciseUsage } from "@/features/exercises/hooks";
import { groupSessions } from "@/features/exercises/sessions";
import { useLiftGoal } from "@/features/goals/hooks";
import { LiftGoal } from "@/features/goals/LiftGoal";
import { usePreferences } from "@/features/profile/PreferencesProvider";

const CHOICES = 10;

function suggestTarget(bestKg: number): number {
  if (bestKg <= 0) return 60;
  return Math.ceil((bestKg * 1.08) / 5) * 5;
}

export default function GoalsScreen() {
  const { weeklyGoal, setWeeklyGoal, liftGoal, setLiftGoal, unit } = usePreferences();
  const current = useLiftGoal();
  const [editing, setEditing] = useState(liftGoal === null);

  return (
    <Screen scroll edges={[]} contentContainerStyle={styles.content}>
      <View style={styles.section}>
        <SectionLabel>Weekly goal</SectionLabel>
        <View style={styles.stepper}>
          <IconButton
            icon={Minus}
            label="Fewer workouts"
            tone="surface"
            onPress={() => setWeeklyGoal(weeklyGoal - 1)}
          />
          <View
            style={styles.stepperValue}
            accessible
            accessibilityRole="text"
            accessibilityLabel={`${weeklyGoal} ${weeklyGoal === 1 ? "workout a week" : "workouts a week"}`}
            accessibilityLiveRegion="polite"
          >
            <AppText variant="display" style={tabular}>
              {weeklyGoal}
            </AppText>
            <AppText variant="label" color={Colors.muted} align="center" style={styles.stretch}>
              {weeklyGoal === 1 ? "workout a week" : "workouts a week"}
            </AppText>
          </View>
          <IconButton
            icon={Plus}
            label="More workouts"
            tone="surface"
            onPress={() => setWeeklyGoal(weeklyGoal + 1)}
          />
        </View>
        <AppText variant="label" color={Colors.muted}>
          Meet it to grow your streak. Every {WEEKS_PER_FREEZE} weeks on goal earn a freeze that
          covers one missed week, for a cold or a holiday.
        </AppText>
      </View>

      <View style={styles.section}>
        <SectionLabel>Lift goal</SectionLabel>
        {current && !editing ? (
          <>
            <LiftGoal goal={current} unit={unit} />
            <View style={styles.actions}>
              <Button
                label="Change goal"
                variant="secondary"
                style={styles.flex}
                onPress={() => setEditing(true)}
              />
              <Button
                label="Remove"
                variant="ghost"
                onPress={() => {
                  setLiftGoal(null);
                  setEditing(true);
                }}
              />
            </View>
          </>
        ) : (
          <LiftGoalEditor
            initialExerciseId={liftGoal?.exerciseId ?? null}
            onSave={(goal) => {
              setLiftGoal(goal);
              setEditing(false);
            }}
          />
        )}
      </View>
      <KeyboardToolbar />
    </Screen>
  );
}

function LiftGoalEditor({
  initialExerciseId,
  onSave,
}: {
  initialExerciseId: string | null;
  onSave: (goal: { exerciseId: string; weightKg: number }) => void;
}) {
  const { unit } = usePreferences();
  const exercises = useExercises();
  const usage = useExerciseUsage();
  const [exerciseId, setExerciseId] = useState<string | null>(initialExerciseId);
  const [target, setTarget] = useState<number | null>(null);
  const history = useExerciseHistory(exerciseId ?? "");

  const choices = (exercises ?? [])
    .filter((e) => e.trackingType === "weight_reps" && (usage?.get(e.id) ?? 0) > 0)
    .sort((a, b) => (usage?.get(b.id) ?? 0) - (usage?.get(a.id) ?? 0))
    .slice(0, CHOICES);

  const best = Math.max(0, ...groupSessions(history ?? []).map((s) => bestOneRepMax(s.sets) ?? 0));
  const suggested = toDisplayWeight(suggestTarget(best), unit);
  const value = target ?? (exerciseId ? suggested : null);

  if (choices.length === 0) {
    return (
      <AppText color={Colors.muted}>
        Log a few workouts with weights first; your most frequent lifts show up here to pick from.
      </AppText>
    );
  }

  return (
    <View style={styles.editor}>
      <View accessibilityRole="radiogroup" accessibilityLabel="Lift">
        {choices.map((exercise, index) => {
          const selected = exercise.id === exerciseId;
          return (
            <Pressable
              key={exercise.id}
              onPress={() => {
                setExerciseId(exercise.id);
                setTarget(null);
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={exercise.name}
              style={({ pressed }) => [
                styles.choice,
                index > 0 && styles.divider,
                pressed && styles.pressed,
              ]}
            >
              <ExerciseImage exerciseId={exercise.id} name={exercise.name} style={styles.thumb} />
              <AppText variant="bold" style={styles.flex} numberOfLines={1}>
                {exercise.name}
              </AppText>
              <View style={[styles.radio, selected && styles.radioOn]} />
            </Pressable>
          );
        })}
      </View>

      {exerciseId ? (
        <View style={styles.target}>
          <View style={styles.flex}>
            <AppText variant="bold">Target 1RM</AppText>
            <AppText variant="label" color={Colors.muted}>
              {best > 0
                ? `Your best estimated 1RM so far: ${Math.round(toDisplayWeight(best, unit))} ${unit}`
                : "No sets with a weight yet"}
            </AppText>
          </View>
          <NumberInput
            value={value}
            onChange={setTarget}
            accessibilityLabel={`Target in ${unit}`}
            style={styles.targetInput}
          />
          <AppText variant="bold" color={Colors.muted}>
            {unit}
          </AppText>
        </View>
      ) : null}

      <Button
        label="Save goal"
        size="lg"
        disabled={!exerciseId || !value || value <= 0}
        onPress={() => {
          if (exerciseId && value) onSave({ exerciseId, weightKg: fromDisplayWeight(value, unit) });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: Spacing.xxl,
  },
  section: {
    gap: Spacing.md,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  stepperValue: {
    flex: 1,
    alignItems: "center",
  },
  // Android measures this label short and clips it unless it spans the column.
  stretch: {
    alignSelf: "stretch",
  },
  actions: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  flex: {
    flex: 1,
  },
  editor: {
    gap: Spacing.lg,
  },
  choice: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    minHeight: 56,
    paddingVertical: Spacing.sm,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: Colors.hairline,
  },
  pressed: {
    opacity: 0.6,
  },
  thumb: {
    width: 40,
    height: 40,
    borderRadius: Radii.sm,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: Colors.faint,
  },
  radioOn: {
    borderColor: Colors.text,
    borderWidth: 7,
  },
  target: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
  },
  targetInput: {
    width: 88,
  },
});
