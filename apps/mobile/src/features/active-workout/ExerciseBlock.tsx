import { formatClock, setNumbers, type WeightUnit } from "@griplog/core";
import { useRouter } from "expo-router";
import { MoreHorizontal, Timer } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useShallow } from "zustand/react/shallow";

import { AppText, OptionsSheet } from "@/components/ui";
import { Colors, Fonts, Spacing } from "@/constants/theme";
import { ExerciseImage } from "@/features/exercises/ExerciseImage";
import { PlateHint } from "@/features/plates/PlateHint";
import { confirm } from "@/lib/dialog";

import { blockStyles } from "./block-styles";
import { columnsFor } from "./columns";
import { SET_ROW_COLUMNS, SetRow } from "./SetRow";
import { SupersetTag } from "./SupersetTag";
import { supersetLetters, supersetPosition } from "./supersets";
import { useActiveWorkout } from "./use-active-workout";

export const REST_OPTIONS = [0, 30, 60, 90, 120, 150, 180, 240, 300];

type ExerciseBlockProps = {
  exerciseId: string;
  unit: WeightUnit;
  isFirst: boolean;
  isLast: boolean;
};

export function ExerciseBlock({ exerciseId, unit, isFirst, isLast }: ExerciseBlockProps) {
  const router = useRouter();
  const exercise = useActiveWorkout((state) =>
    state.workout?.exercises.find((e) => e.id === exerciseId),
  );
  // Only the superset layout, so typing in another exercise does not re-render this one.
  const superset = useActiveWorkout(
    useShallow((state) => {
      const groups = (state.workout?.exercises ?? []).map((e) => ({
        id: e.id,
        supersetId: e.supersetId ?? null,
      }));
      const own = groups.find((e) => e.id === exerciseId)?.supersetId ?? null;
      if (own === null) return { letter: null, position: null };
      return {
        letter: supersetLetters(groups).get(own) ?? null,
        position: supersetPosition(groups, exerciseId),
      };
    }),
  );
  const actions = useActiveWorkout.getState();
  const [menu, setMenu] = useState<"main" | "rest" | null>(null);

  if (!exercise) return null;

  const columns = columnsFor(exercise.trackingType, unit);
  const numbers = setNumbers(exercise.sets);
  const linkedBelow = superset.position === "first" || superset.position === "middle";
  // The plates are for the set about to be done: what was typed, else what last time suggests.
  const nextIndex = exercise.sets.findIndex((set) => !set.completed);
  const nextWeightKg =
    exercise.sets[nextIndex]?.weightKg ?? exercise.previous[nextIndex]?.weightKg ?? null;

  return (
    <View style={[blockStyles.block, !isFirst && blockStyles.divider]}>
      <View style={blockStyles.header}>
        <Pressable
          style={({ pressed }) => [blockStyles.titleArea, pressed && blockStyles.pressed]}
          onPress={() => router.push(`/exercises/${encodeURIComponent(exercise.exerciseId)}`)}
          accessibilityRole="link"
          accessibilityLabel={exercise.name}
          accessibilityHint="Opens the exercise"
        >
          <ExerciseImage
            exerciseId={exercise.exerciseId}
            name={exercise.name}
            trackingType={exercise.trackingType}
          />
          <View style={blockStyles.title}>
            <AppText variant="heading" numberOfLines={2}>
              {exercise.name}
            </AppText>
            {superset.letter ? <SupersetTag letter={superset.letter} /> : null}
          </View>
        </Pressable>
        <Pressable
          onPress={() => setMenu("main")}
          accessibilityRole="button"
          accessibilityLabel={`${exercise.name} options`}
          style={({ pressed }) => [blockStyles.menuButton, pressed && blockStyles.pressed]}
        >
          <MoreHorizontal color={Colors.muted} size={22} strokeWidth={2} />
        </Pressable>
      </View>

      <TextInput
        keyboardAppearance="dark"
        value={exercise.notes ?? ""}
        onChangeText={(notes) => actions.setExerciseNotes(exerciseId, notes)}
        placeholder="Add notes"
        placeholderTextColor={Colors.muted}
        selectionColor={Colors.accent}
        accessibilityLabel={`Notes for ${exercise.name}`}
        style={styles.notes}
        multiline
      />

      <Pressable
        onPress={() => setMenu("rest")}
        style={({ pressed }) => [blockStyles.rest, pressed && blockStyles.pressed]}
        accessibilityRole="button"
        accessibilityHint="Changes the rest timer"
      >
        <Timer color={Colors.muted} size={14} strokeWidth={2} />
        <AppText variant="label" color={Colors.muted}>
          {linkedBelow
            ? "No rest within the superset"
            : `Rest ${exercise.restSeconds > 0 ? formatClock(exercise.restSeconds) : "off"}`}
        </AppText>
      </Pressable>

      {exercise.trackingType === "weight_reps" ? (
        <PlateHint exerciseId={exercise.exerciseId} weightKg={nextWeightKg} unit={unit} />
      ) : null}

      <View
        style={blockStyles.tableHeader}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <AppText
          variant="caption"
          color={Colors.muted}
          style={{ width: SET_ROW_COLUMNS.label }}
          align="center"
        >
          Set
        </AppText>
        <AppText variant="caption" color={Colors.muted} style={blockStyles.flex}>
          Previous
        </AppText>
        {columns.map((column) => (
          <AppText
            key={column.key}
            variant="caption"
            color={Colors.muted}
            style={{ width: SET_ROW_COLUMNS.input }}
            align="center"
          >
            {column.label}
          </AppText>
        ))}
        <View style={{ width: SET_ROW_COLUMNS.check }} />
      </View>

      {exercise.sets.map((set, index) => (
        <Animated.View key={set.id} entering={FadeIn.duration(220)}>
          <SetRow
            exerciseId={exerciseId}
            setId={set.id}
            workingIndex={numbers[index] ?? 0}
            previous={exercise.previous[index]}
            trackingType={exercise.trackingType}
            unit={unit}
          />
        </Animated.View>
      ))}

      <Pressable
        onPress={() => actions.addSet(exerciseId)}
        style={({ pressed }) => [blockStyles.addSet, pressed && blockStyles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={`Add set to ${exercise.name}`}
        testID={`add-set-${exerciseId}`}
      >
        <AppText variant="bold" style={blockStyles.addSetLabel}>
          + Add set
        </AppText>
      </Pressable>

      {/* Drawn last so it sits over the set rows; a border would change the layout. */}
      {superset.letter ? (
        <View
          style={[
            blockStyles.stripe,
            superset.position === "first" && blockStyles.stripeFirst,
            superset.position === "last" && blockStyles.stripeLast,
          ]}
        />
      ) : null}

      <OptionsSheet
        visible={menu === "main"}
        title={exercise.name}
        onClose={() => setMenu(null)}
        options={[
          ...(isFirst
            ? []
            : [{ label: "Move up", onPress: () => actions.moveExercise(exerciseId, -1) }]),
          ...(isLast
            ? []
            : [{ label: "Move down", onPress: () => actions.moveExercise(exerciseId, 1) }]),
          ...(isLast || linkedBelow
            ? []
            : [
                {
                  label: "Superset with next exercise",
                  onPress: () => actions.linkSuperset(exerciseId),
                },
              ]),
          ...(superset.letter
            ? [{ label: "Remove from superset", onPress: () => actions.unlinkSuperset(exerciseId) }]
            : []),
          { label: "Rest timer", onPress: () => setTimeout(() => setMenu("rest"), 250) },
          {
            label: "Remove exercise",
            destructive: true,
            onPress: () =>
              confirm({
                title: `Remove ${exercise.name}?`,
                message: "Its sets in this workout will be lost.",
                confirmLabel: "Remove",
                destructive: true,
                onConfirm: () => actions.removeExercise(exerciseId),
              }),
          },
        ]}
      />
      <OptionsSheet
        visible={menu === "rest"}
        title="Rest after each set"
        onClose={() => setMenu(null)}
        options={REST_OPTIONS.map((seconds) => ({
          label: seconds === 0 ? "Off" : formatClock(seconds),
          selected: exercise.restSeconds === seconds,
          onPress: () => actions.setRestSeconds(exerciseId, seconds),
        }))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  notes: {
    marginHorizontal: Spacing.gutter,
    marginTop: Spacing.sm,
    paddingVertical: 4,
    color: Colors.text,
    fontFamily: Fonts.regular,
    fontSize: 14,
  },
});
