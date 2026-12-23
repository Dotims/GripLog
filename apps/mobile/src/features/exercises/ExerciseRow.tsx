import { Check } from "lucide-react-native";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui";
import { Colors, Radii, Spacing, tabular } from "@/constants/theme";

import { ExerciseImage } from "./ExerciseImage";
import type { ExerciseListItem } from "./repository";

type ExerciseRowProps = {
  exercise: ExerciseListItem;
  onPress: () => void;
  /** Set in the picker, where rows are ticked instead of opened. */
  selected?: boolean;
  uses?: number;
};

export function ExerciseRow({ exercise, onPress, selected, uses }: ExerciseRowProps) {
  const { name, equipment, primaryMuscles, isCustom, trackingType } = exercise;
  const meta = [primaryMuscles[0], equipment, isCustom ? "custom" : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={selected === undefined ? "button" : "checkbox"}
      accessibilityState={selected === undefined ? undefined : { checked: selected }}
      accessibilityLabel={[name, meta, uses ? `logged ${uses} times` : null]
        .filter(Boolean)
        .join(", ")}
      testID={`exercise-${exercise.id}`}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <ExerciseImage
        exerciseId={exercise.id}
        name={name}
        trackingType={trackingType}
        style={styles.thumb}
      />
      <View style={styles.body}>
        <AppText variant="bold" numberOfLines={2}>
          {name}
        </AppText>
        {meta ? (
          <AppText variant="label" color={Colors.muted} numberOfLines={1} style={styles.meta}>
            {meta}
          </AppText>
        ) : null}
      </View>
      {selected ? (
        <View style={styles.check}>
          <Check color={Colors.background} size={15} strokeWidth={3} />
        </View>
      ) : uses ? (
        <AppText variant="label" color={Colors.muted} style={tabular}>
          {uses}×
        </AppText>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.hairline,
  },
  pressed: {
    opacity: 0.6,
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: Radii.sm,
  },
  body: {
    flex: 1,
    gap: 2,
  },
  meta: {
    textTransform: "capitalize",
  },
  check: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.text,
    borderRadius: Radii.pill,
  },
});
