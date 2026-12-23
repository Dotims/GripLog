import { formatClock, setLabel, setNumbers, type WeightUnit } from "@griplog/core";
import { MoreHorizontal, Timer } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useShallow } from "zustand/react/shallow";

import {
  AppText,
  DurationInput,
  NumberInput,
  OptionsSheet,
  RepRangeInput,
  SwipeToDelete,
} from "@/components/ui";
import { Colors, Spacing } from "@/constants/theme";
import { columnsFor, type SetColumn } from "@/features/active-workout/columns";
import { REST_OPTIONS } from "@/features/active-workout/ExerciseBlock";
import { blockStyles } from "@/features/active-workout/block-styles";
import {
  SET_LABEL_WIDTH,
  SET_TYPE_LABELS,
  SetTypeLabel,
} from "@/features/active-workout/SetTypeLabel";
import { SupersetTag } from "@/features/active-workout/SupersetTag";
import { supersetLetters, supersetPosition } from "@/features/active-workout/supersets";
import { ExerciseImage } from "@/features/exercises/ExerciseImage";

import { useRoutineDraft, type RoutineDraftSet } from "./routine-draft";

type RoutineExerciseBlockProps = {
  exerciseId: string;
  unit: WeightUnit;
  defaultRestSeconds: number;
  isFirst: boolean;
  isLast: boolean;
};

export function RoutineExerciseBlock({
  exerciseId,
  unit,
  defaultRestSeconds,
  isFirst,
  isLast,
}: RoutineExerciseBlockProps) {
  const exercise = useRoutineDraft((state) =>
    state.draft?.exercises.find((e) => e.id === exerciseId),
  );
  const superset = useRoutineDraft(
    useShallow((state) => {
      const groups = state.draft?.exercises ?? [];
      const own = groups.find((e) => e.id === exerciseId)?.supersetId ?? null;
      if (own === null) return { letter: null, position: null };
      return {
        letter: supersetLetters(groups).get(own) ?? null,
        position: supersetPosition(groups, exerciseId),
      };
    }),
  );
  const actions = useRoutineDraft.getState();
  const [menu, setMenu] = useState<"main" | "rest" | null>(null);
  const [typeMenuFor, setTypeMenuFor] = useState<RoutineDraftSet | null>(null);

  if (!exercise) return null;

  const columns = columnsFor(exercise.trackingType, unit);
  const numbers = setNumbers(exercise.sets);
  const linkedBelow = superset.position === "first" || superset.position === "middle";
  const rest = exercise.restSeconds ?? defaultRestSeconds;

  return (
    <View style={[blockStyles.block, !isFirst && blockStyles.divider]}>
      <View style={blockStyles.header}>
        <ExerciseImage
          exerciseId={exercise.exerciseId}
          name={exercise.name}
          trackingType={exercise.trackingType}
          style={blockStyles.thumb}
        />
        <View style={blockStyles.title}>
          <AppText variant="heading" numberOfLines={2}>
            {exercise.name}
          </AppText>
          {superset.letter ? <SupersetTag letter={superset.letter} /> : null}
        </View>
        <Pressable
          onPress={() => setMenu("main")}
          accessibilityRole="button"
          accessibilityLabel={`${exercise.name} options`}
          style={({ pressed }) => [blockStyles.menuButton, pressed && blockStyles.pressed]}
        >
          <MoreHorizontal color={Colors.muted} size={22} strokeWidth={2} />
        </Pressable>
      </View>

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
            : `Rest ${rest > 0 ? formatClock(rest) : "off"}`}
        </AppText>
      </Pressable>

      <View
        style={blockStyles.tableHeader}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <AppText
          variant="caption"
          color={Colors.muted}
          style={{ width: SET_LABEL_WIDTH }}
          align="center"
        >
          Set
        </AppText>
        {columns.map((column) => (
          <AppText
            key={column.key}
            variant="caption"
            color={Colors.muted}
            style={blockStyles.flex}
            align="center"
          >
            {column.key === "reps" ? "Reps or range" : column.label}
          </AppText>
        ))}
      </View>

      {exercise.sets.map((set, index) => (
        <Animated.View key={set.id} entering={FadeIn.duration(220)}>
          <SwipeToDelete
            onDelete={() => actions.removeSet(exerciseId, set.id)}
            accessibilityLabel="Delete set"
          >
            <View style={styles.setRow}>
              <SetTypeLabel
                label={setLabel(set.type, numbers[index] ?? 0)}
                onPress={() => setTypeMenuFor(set)}
                accessibilityLabel={`Set ${setLabel(set.type, numbers[index] ?? 0)} options`}
              />
              {columns.map((column) => (
                <TargetField
                  key={column.key}
                  column={column}
                  set={set}
                  onChange={(patch) => actions.updateSet(exerciseId, set.id, patch)}
                />
              ))}
            </View>
          </SwipeToDelete>
        </Animated.View>
      ))}

      <Pressable
        onPress={() => actions.addSet(exerciseId)}
        style={({ pressed }) => [blockStyles.addSet, pressed && blockStyles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={`Add set to ${exercise.name}`}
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
            onPress: () => actions.removeExercise(exerciseId),
          },
        ]}
      />
      <OptionsSheet
        visible={menu === "rest"}
        title="Rest after each set"
        onClose={() => setMenu(null)}
        options={[
          {
            label: `Default (${formatClock(defaultRestSeconds)})`,
            selected: exercise.restSeconds === null,
            onPress: () => actions.setRestSeconds(exerciseId, null),
          },
          ...REST_OPTIONS.map((seconds) => ({
            label: seconds === 0 ? "Off" : formatClock(seconds),
            selected: exercise.restSeconds === seconds,
            onPress: () => actions.setRestSeconds(exerciseId, seconds),
          })),
        ]}
      />
      <OptionsSheet
        visible={typeMenuFor !== null}
        title="Set type"
        onClose={() => setTypeMenuFor(null)}
        options={
          typeMenuFor
            ? [
                ...(["normal", "warmup", "dropset", "failure"] as const).map((type) => ({
                  label: SET_TYPE_LABELS[type],
                  selected: typeMenuFor.type === type,
                  onPress: () => actions.updateSet(exerciseId, typeMenuFor.id, { type }),
                })),
                {
                  label: "Delete set",
                  destructive: true,
                  onPress: () => actions.removeSet(exerciseId, typeMenuFor.id),
                },
              ]
            : []
        }
      />
    </View>
  );
}

function TargetField({
  column,
  set,
  onChange,
}: {
  column: SetColumn;
  set: RoutineDraftSet;
  onChange: (patch: Partial<RoutineDraftSet>) => void;
}) {
  if (column.key === "reps") {
    return (
      <RepRangeInput
        value={{ reps: set.reps, repsMax: set.repsMax }}
        onChange={onChange}
        placeholder="-"
        accessibilityLabel="Reps or rep range"
        style={styles.flex}
      />
    );
  }
  if (column.kind === "duration") {
    return (
      <DurationInput
        value={set.durationSeconds}
        onChange={(durationSeconds) => onChange({ durationSeconds })}
        placeholder="-"
        accessibilityLabel="Target time"
        style={styles.flex}
      />
    );
  }
  return (
    <NumberInput
      value={column.read({ ...set, durationSeconds: set.durationSeconds })}
      onChange={(value) => {
        const patch = column.write(value);
        onChange({
          ...(patch.weightKg !== undefined ? { weightKg: patch.weightKg } : {}),
          ...(patch.distanceMeters !== undefined ? { distanceMeters: patch.distanceMeters } : {}),
        });
      }}
      decimals={column.decimals}
      placeholder="-"
      accessibilityLabel={column.label}
      style={styles.flex}
    />
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  setRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    paddingHorizontal: Spacing.gutter,
    paddingVertical: 5,
    backgroundColor: Colors.background,
  },
});
