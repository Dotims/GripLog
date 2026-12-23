import { WEEKS_PER_FREEZE, type WeeklyGoal } from "@griplog/core";
import { Check, ChevronRight, Flame, Snowflake } from "lucide-react-native";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui";
import { Colors, Radii, Spacing } from "@/constants/theme";

const DAYS = ["M", "T", "W", "T", "F", "S", "S"];

function DayDot({ index, trained, today }: { index: number; trained: boolean; today: number }) {
  const past = index < today;
  return (
    <View style={styles.day}>
      <AppText variant="caption" color={index === today ? Colors.text : Colors.muted}>
        {DAYS[index]}
      </AppText>
      {trained ? (
        <View style={[styles.dot, styles.trained]}>
          <Check color={Colors.background} size={16} strokeWidth={3} />
        </View>
      ) : (
        <View
          style={[styles.dot, index === today ? styles.today : past ? styles.past : styles.future]}
        />
      )}
    </View>
  );
}

/** This week against the weekly goal: trained days, the streak and the freeze. */
export function WeekGoal({ goal, onPress }: { goal: WeeklyGoal; onPress?: () => void }) {
  const today = (new Date().getDay() + 6) % 7;
  const met = goal.thisWeek >= goal.goal;
  const left = goal.goal - goal.thisWeek;
  const freezeReady = goal.freezeProgress >= WEEKS_PER_FREEZE;

  const body = (
    <>
      <View style={styles.row}>
        <AppText variant="heading" accessibilityRole="header" style={styles.flex}>
          This week
        </AppText>
        {onPress ? <ChevronRight color={Colors.muted} size={18} strokeWidth={2} /> : null}
      </View>

      <View style={styles.count}>
        <AppText variant="number">{goal.thisWeek}</AppText>
        <AppText color={Colors.muted} style={styles.flex}>
          of {goal.goal} workouts
        </AppText>
        <Flame color={goal.streak > 0 ? Colors.text : Colors.faint} size={14} strokeWidth={2} />
        <AppText variant="label" color={Colors.muted}>
          {goal.streak > 0 ? `${goal.streak}-week streak` : "No streak yet"}
        </AppText>
      </View>

      {/* Seven letters and dots say less than "2 of 4 workouts" above them. */}
      <View style={styles.days} aria-hidden>
        {DAYS.map((_, index) => (
          <DayDot key={index} index={index} trained={goal.days[index] ?? false} today={today} />
        ))}
      </View>

      <View style={styles.row}>
        <AppText variant="label" color={met ? Colors.text : Colors.muted} style={styles.flex}>
          {met
            ? "Goal met for this week."
            : `${left} more ${left === 1 ? "workout" : "workouts"} to keep the streak`}
        </AppText>
        <Snowflake color={freezeReady ? Colors.freeze : Colors.faint} size={14} strokeWidth={2} />
        <AppText variant="label" color={freezeReady ? Colors.freeze : Colors.muted}>
          {freezeReady ? "Freeze ready" : `${goal.freezeProgress}/${WEEKS_PER_FREEZE}`}
        </AppText>
      </View>
    </>
  );

  if (!onPress) return <View style={styles.block}>{body}</View>;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.block, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: Spacing.md,
  },
  pressed: {
    opacity: 0.6,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  flex: {
    flex: 1,
  },
  count: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
  },
  days: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  day: {
    alignItems: "center",
    gap: 6,
  },
  dot: {
    width: 32,
    height: 32,
    borderRadius: Radii.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  trained: {
    backgroundColor: Colors.text,
  },
  today: {
    borderWidth: 2,
    borderColor: Colors.accent,
  },
  past: {
    backgroundColor: Colors.surfaceAlt,
  },
  future: {
    borderWidth: 1,
    borderColor: Colors.faint,
  },
});
