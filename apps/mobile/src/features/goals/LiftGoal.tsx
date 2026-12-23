import { formatNumber, toDisplayWeight, type WeightUnit } from "@griplog/core";
import { ChevronRight } from "lucide-react-native";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui";
import { Colors, Spacing } from "@/constants/theme";
import { formatForecast } from "@/lib/dates";

import { GoalRing } from "./GoalRing";
import type { useLiftGoal } from "./hooks";

type Goal = NonNullable<ReturnType<typeof useLiftGoal>>;

function forecastLine(goal: Goal): string {
  if (goal.reached) return "Goal reached.";
  if (goal.expectedAt) return `On track ${formatForecast(goal.expectedAt)}`;
  if (goal.currentKg === 0) return "Log this lift to start tracking it.";
  return "No upward trend in the last 12 weeks.";
}

/** The lift being chased: the ring is one of the few places the accent shows progress. */
export function LiftGoal({
  goal,
  unit,
  onPress,
}: {
  goal: Goal;
  unit: WeightUnit;
  onPress?: () => void;
}) {
  const current = formatNumber(toDisplayWeight(goal.currentKg, unit), 1);
  const target = formatNumber(toDisplayWeight(goal.targetKg, unit), 1);
  const percent = Math.round(goal.progress * 100);

  const body = (
    <>
      <GoalRing progress={goal.progress} size={96} stroke={8}>
        <AppText variant="number">{current}</AppText>
        <AppText variant="caption" color={Colors.muted}>
          of {target}
        </AppText>
      </GoalRing>
      <View style={styles.text}>
        <AppText variant="heading" numberOfLines={2}>
          {target} {unit} {goal.name}
        </AppText>
        <AppText variant="label" color={Colors.muted}>
          {goal.reached ? forecastLine(goal) : `${percent}% there. ${forecastLine(goal)}`}
        </AppText>
      </View>
      {onPress ? <ChevronRight color={Colors.muted} size={18} strokeWidth={2} /> : null}
    </>
  );

  if (!onPress) {
    return (
      <View
        style={styles.row}
        accessible
        accessibilityLabel={`Goal: ${target} ${unit} ${goal.name}. Now ${current}, ${percent} percent. ${forecastLine(goal)}`}
      >
        {body}
      </View>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Goal: ${target} ${unit} ${goal.name}. Now ${current}, ${percent} percent. ${forecastLine(goal)}`}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.lg,
  },
  pressed: {
    opacity: 0.6,
  },
  text: {
    flex: 1,
    gap: Spacing.xs,
  },
});
