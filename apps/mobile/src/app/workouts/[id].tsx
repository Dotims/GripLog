import {
  estimateOneRepMax,
  formatDuration,
  formatNumber,
  setLabel,
  setNumbers,
  toDisplayWeight,
} from "@griplog/core";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ChevronRight, ClipboardPlus, Repeat, Trash2, Trophy } from "lucide-react-native";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText, Button, Figures, Screen, SectionLabel } from "@/components/ui";
import { Colors, Radii, Spacing } from "@/constants/theme";
import { useDatabase } from "@/db/DatabaseProvider";
import { toRoutineInput } from "@/features/active-workout/draft";
import { SET_TYPE_NAMES } from "@/features/active-workout/SetTypeLabel";
import { SupersetTag } from "@/features/active-workout/SupersetTag";
import { supersetLetters } from "@/features/active-workout/supersets";
import { useStartWorkout } from "@/features/active-workout/use-start-workout";
import { ExerciseImage } from "@/features/exercises/ExerciseImage";
import { musclesWorked } from "@/features/muscles/muscles";
import { MusclesWorked } from "@/features/muscles/MusclesWorked";
import { usePreferences } from "@/features/profile/PreferencesProvider";
import { saveRoutine } from "@/features/routines/repository";
import { formatSetValue } from "@/features/workouts/format-set";
import { useWorkout } from "@/features/workouts/hooks";
import { discardPhotoFiles } from "@/features/workouts/photos";
import { deleteWorkout } from "@/features/workouts/repository";
import { summariseWorkout } from "@/features/workouts/summary";
import { WorkoutPhotos } from "@/features/workouts/WorkoutPhotos";
import { formatRelativeDay, formatTime } from "@/lib/dates";
import { confirm, notify } from "@/lib/dialog";

export default function WorkoutDetailScreen() {
  const router = useRouter();
  const db = useDatabase();
  const { unit } = usePreferences();
  const { id } = useLocalSearchParams<{ id: string }>();
  const workout = useWorkout(id);
  const { repeatWorkout } = useStartWorkout();

  if (!workout || workout.deletedAt) {
    return (
      <Screen edges={[]}>
        <AppText color={Colors.muted} style={styles.missing}>
          This workout was deleted.
        </AppText>
      </Screen>
    );
  }

  const summary = summariseWorkout(workout);
  const letters = supersetLetters(workout.exercises);
  const recordSets = new Set(workout.records.map((r) => r.setId));
  const muscles = musclesWorked(
    workout.exercises.map((e) => ({
      primaryMuscles: e.exercise.primaryMuscles,
      secondaryMuscles: e.exercise.secondaryMuscles,
      sets: e.sets.length,
    })),
  );

  const saveAsRoutine = () => {
    saveRoutine(
      db,
      toRoutineInput(
        workout.title,
        workout.exercises.map((e) => ({
          exerciseId: e.exerciseId,
          restSeconds: null,
          notes: e.notes,
          supersetId: e.supersetId,
          sets: e.sets,
        })),
      ),
    );
    notify("Routine saved", `"${workout.title}" is now in your routines.`);
  };

  const remove = () =>
    confirm({
      title: "Delete workout?",
      message: "Records from it are recalculated from your other workouts.",
      confirmLabel: "Delete",
      destructive: true,
      onConfirm: () => {
        discardPhotoFiles(deleteWorkout(db, workout.id));
        router.back();
      },
    });

  return (
    <Screen scroll edges={[]} contentContainerStyle={styles.content}>
      <View style={styles.heading}>
        <AppText variant="display" accessibilityRole="header">
          {workout.title}
        </AppText>
        <AppText color={Colors.muted}>
          {formatRelativeDay(workout.startedAt)} at {formatTime(workout.startedAt)}
          {workout.source === "hevy" ? " · imported" : ""}
        </AppText>
        {summary.records > 0 ? (
          <View style={styles.records}>
            <Trophy color={Colors.gold} size={14} strokeWidth={2.2} />
            <AppText variant="label" color={Colors.gold}>
              {summary.records} personal {summary.records === 1 ? "record" : "records"}
            </AppText>
          </View>
        ) : null}
        {workout.notes ? <AppText>{workout.notes}</AppText> : null}
      </View>

      {/* Three figures, so the row fits on one line on a narrow phone. */}
      <Figures
        items={[
          { label: "Time", value: formatDuration(summary.durationSeconds) },
          {
            label: "Volume",
            value: formatNumber(toDisplayWeight(summary.volumeKg, unit), 0),
            unit,
          },
          { label: "Sets", value: String(summary.sets) },
        ]}
      />

      {muscles.length > 0 ? <MusclesWorked muscles={muscles} /> : null}

      <View style={styles.section}>
        <SectionLabel>Photos</SectionLabel>
        <WorkoutPhotos workoutId={workout.id} />
      </View>

      <View>
        {workout.exercises.map((block, blockIndex) => {
          const numbers = setNumbers(block.sets);
          const weighted = block.exercise.trackingType === "weight_reps";
          return (
            <View key={block.id} style={[styles.block, blockIndex > 0 && styles.divider]}>
              <Pressable
                onPress={() => router.push(`/exercises/${encodeURIComponent(block.exerciseId)}`)}
                style={({ pressed }) => [styles.blockHeader, pressed && styles.pressed]}
                accessibilityRole="link"
                accessibilityLabel={block.exercise.name}
                accessibilityHint="Opens the exercise"
              >
                <ExerciseImage
                  exerciseId={block.exerciseId}
                  name={block.exercise.name}
                  trackingType={block.exercise.trackingType}
                  style={styles.thumb}
                />
                <View style={styles.flexColumn}>
                  <AppText variant="heading">{block.exercise.name}</AppText>
                  {block.supersetId !== null && letters.has(block.supersetId) ? (
                    <SupersetTag letter={letters.get(block.supersetId)!} />
                  ) : null}
                </View>
                <ChevronRight color={Colors.muted} size={18} strokeWidth={2} />
              </Pressable>
              {block.notes ? <AppText color={Colors.muted}>{block.notes}</AppText> : null}
              <View>
                {block.sets.map((set, index) => {
                  const estimate = weighted ? estimateOneRepMax(set.weightKg, set.reps) : null;
                  const label = setLabel(set.type, numbers[index] ?? 0);
                  const value = formatSetValue(set, block.exercise.trackingType, unit);
                  const isRecord = recordSets.has(set.id);
                  return (
                    <View
                      key={set.id}
                      style={styles.setRow}
                      accessible
                      accessibilityLabel={[
                        `${SET_TYPE_NAMES[set.type]} ${set.type === "normal" ? label : ""}`.trim(),
                        value,
                        set.rpe ? `RPE ${set.rpe}` : null,
                        isRecord ? "personal record" : null,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    >
                      <AppText variant="mono" color={Colors.muted} style={styles.setLabel}>
                        {label}
                      </AppText>
                      <AppText variant="mono">{value}</AppText>
                      {set.rpe ? (
                        <AppText variant="mono" color={Colors.muted}>
                          RPE {set.rpe}
                        </AppText>
                      ) : null}
                      {isRecord ? <Trophy color={Colors.gold} size={15} strokeWidth={2.2} /> : null}
                      <View style={styles.flex} />
                      {estimate ? (
                        <AppText variant="mono" color={Colors.muted}>
                          1RM {formatNumber(toDisplayWeight(estimate, unit))}
                        </AppText>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            </View>
          );
        })}
      </View>

      <View style={styles.actions}>
        <Button
          label="Repeat workout"
          icon={Repeat}
          size="lg"
          onPress={() => repeatWorkout(workout.id)}
        />
        <Button
          label="Save as routine"
          icon={ClipboardPlus}
          variant="secondary"
          onPress={saveAsRoutine}
        />
        <Button label="Delete workout" icon={Trash2} variant="danger" onPress={remove} />
      </View>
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
  heading: {
    gap: Spacing.xs,
  },
  records: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  section: {
    gap: Spacing.md,
  },
  block: {
    paddingVertical: Spacing.md,
    gap: Spacing.sm,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: Colors.hairline,
  },
  blockHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
  },
  pressed: {
    opacity: 0.6,
  },
  thumb: {
    width: 44,
    height: 44,
    borderRadius: Radii.sm,
  },
  flexColumn: {
    flex: 1,
    gap: 2,
  },
  setRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    minHeight: 28,
  },
  setLabel: {
    width: 22,
  },
  flex: {
    flex: 1,
  },
  actions: {
    gap: Spacing.sm,
  },
});
