import { Check } from "lucide-react-native";
import { Pressable, StyleSheet, View } from "react-native";

import { Sparkline } from "@/components/charts/Sparkline";
import { AppText } from "@/components/ui";
import { Colors, Radii, Spacing, tabular } from "@/constants/theme";

import { ExerciseImage } from "./ExerciseImage";
import type { ExerciseListItem } from "./repository";
import { trendWord } from "./trends";

type ExerciseRowProps = {
  exercise: ExerciseListItem;
  onPress: () => void;
  /** Set in the picker, where rows are ticked instead of opened. */
  selected?: boolean;
  uses?: number;
  /** The number charted for each recent session, oldest first. */
  trend?: readonly number[];
};

export function ExerciseRow({ exercise, onPress, selected, uses, trend }: ExerciseRowProps) {
  const { name, equipment, primaryMuscles, isCustom, trackingType } = exercise;
  const meta = [primaryMuscles[0], equipment, isCustom ? "custom" : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={selected === undefined ? "button" : "checkbox"}
      aria-checked={selected}
      testID={`exercise-${exercise.id}`}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <ExerciseImage exerciseId={exercise.id} name={name} trackingType={trackingType} />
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
      ) : (
        <>
          {trend ? (
            <Sparkline values={trend} width={48} height={22} label={trendWord(trend)} />
          ) : null}
          {uses ? (
            <AppText variant="label" color={Colors.muted} style={[tabular, styles.uses]}>
              {uses}×
            </AppText>
          ) : null}
        </>
      )}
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
  body: {
    flex: 1,
    gap: 2,
  },
  meta: {
    textTransform: "capitalize",
  },
  // One width for every count, so the trend lines beside them line up.
  uses: {
    minWidth: 34,
    textAlign: "right",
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
