import { formatDuration, formatNumber, toDisplayWeight } from "@griplog/core";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Trophy } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { AppText, Button, Figures, Screen, SectionLabel } from "@/components/ui";
import { Colors, Spacing, tabular } from "@/constants/theme";
import { useDatabase } from "@/db/DatabaseProvider";
import { useLiftGoal, useWeeklyGoal } from "@/features/goals/hooks";
import { LiftGoal } from "@/features/goals/LiftGoal";
import { WeekGoal } from "@/features/goals/WeekGoal";
import { musclesWorked } from "@/features/muscles/muscles";
import { MusclesWorked } from "@/features/muscles/MusclesWorked";
import { usePreferences } from "@/features/profile/PreferencesProvider";
import { useWorkout, useWorkouts } from "@/features/workouts/hooks";
import { formatRecordValue, recordLabel } from "@/features/workouts/records";
import { workoutCount } from "@/features/workouts/repository";
import { summariseWorkout } from "@/features/workouts/summary";
import { WorkoutPhotos } from "@/features/workouts/WorkoutPhotos";
import { formatRelativeDay, formatTime } from "@/lib/dates";
import { playSound } from "@/lib/sounds";
import { useCountUp } from "@/lib/use-count-up";

export default function WorkoutSummaryScreen() {
  const router = useRouter();
  const db = useDatabase();
  const { unit } = usePreferences();
  const { id } = useLocalSearchParams<{ id: string }>();
  const workout = useWorkout(id);
  const summary = workout ? summariseWorkout(workout) : null;
  const volume = useCountUp(summary ? toDisplayWeight(summary.volumeKg, unit) : 0);
  const sets = useCountUp(summary?.sets ?? 0, 700);
  const history = useWorkouts();
  const week = useWeeklyGoal(history.map((w) => w.startedAt));
  const liftGoal = useLiftGoal();
  const records = workout?.records.length ?? 0;

  const loaded = summary !== null;
  useEffect(() => {
    if (!loaded) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    playSound(records > 0 ? "record" : "complete");
  }, [loaded, records]);

  if (!workout || !summary) return null;
  const names = new Map(workout.exercises.map((e) => [e.exerciseId, e.exercise.name]));
  const muscles = musclesWorked(
    workout.exercises.map((e) => ({
      primaryMuscles: e.exercise.primaryMuscles,
      secondaryMuscles: e.exercise.secondaryMuscles,
      sets: e.sets.length,
    })),
  );
  const trainedGoalLift =
    liftGoal !== null && workout.exercises.some((e) => e.exerciseId === liftGoal.exerciseId);

  return (
    <Screen scroll edges={["top", "bottom"]} contentContainerStyle={styles.content}>
      <Animated.View entering={FadeInDown.delay(120)} style={styles.heading}>
        <AppText variant="display" accessibilityRole="header">
          {workout.title}
        </AppText>
        <AppText color={Colors.muted}>
          Workout {workoutCount(db)} · {formatRelativeDay(workout.startedAt)} at{" "}
          {formatTime(workout.startedAt)}
        </AppText>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(180)}>
        <Figures
          items={[
            { label: "Time", value: formatDuration(summary.durationSeconds) },
            { label: "Volume", value: formatNumber(volume, 0), unit },
            { label: "Sets", value: String(Math.round(sets)) },
          ]}
        />
      </Animated.View>

      {workout.records.length > 0 ? (
        <View style={styles.section}>
          <SectionLabel right={<Trophy color={Colors.gold} size={16} strokeWidth={2.2} />}>
            {`New personal records · ${workout.records.length}`}
          </SectionLabel>
          <View>
            {workout.records.map((record, index) => (
              <Animated.View
                key={record.id}
                entering={FadeInDown.delay(250 + index * 90)}
                style={[styles.record, index > 0 && styles.divider]}
              >
                <View style={styles.flex}>
                  <AppText variant="bold" numberOfLines={1}>
                    {names.get(record.exerciseId)}
                  </AppText>
                  <AppText variant="label" color={Colors.muted}>
                    {recordLabel(record.kind)}
                  </AppText>
                </View>
                <AppText variant="heading" color={Colors.gold} style={tabular}>
                  {formatRecordValue(record.kind, record.value, unit)}
                </AppText>
              </Animated.View>
            ))}
          </View>
        </View>
      ) : (
        <AppText color={Colors.muted}>No new records this time.</AppText>
      )}

      <Animated.View entering={FadeInDown.delay(220)}>
        <WeekGoal goal={week} />
      </Animated.View>

      {muscles.length > 0 ? (
        <Animated.View entering={FadeInDown.delay(300)}>
          <MusclesWorked muscles={muscles} />
        </Animated.View>
      ) : null}

      {trainedGoalLift && liftGoal ? (
        <View style={styles.section}>
          <SectionLabel>Chasing</SectionLabel>
          <LiftGoal goal={liftGoal} unit={unit} />
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionLabel>Photos</SectionLabel>
        <WorkoutPhotos workoutId={workout.id} />
      </View>

      <View style={styles.actions}>
        <Button
          label="Done"
          size="lg"
          onPress={() => router.dismissTo("/")}
          testID="summary-done"
        />
        <Button
          label="View workout"
          variant="ghost"
          onPress={() => router.replace(`/workouts/${workout.id}`)}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingTop: Spacing.xl,
    gap: Spacing.xxl,
  },
  heading: {
    gap: Spacing.xs,
  },
  section: {
    gap: Spacing.md,
  },
  record: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    paddingVertical: Spacing.md,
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
