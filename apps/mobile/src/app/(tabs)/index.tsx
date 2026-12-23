import { formatNumber, toDisplayWeight, weeklyBuckets } from "@griplog/core";
import { useRouter } from "expo-router";
import { Play, Settings, Upload, UserPlus } from "lucide-react-native";
import { useState, type ReactElement } from "react";
import { FlatList, StyleSheet, View } from "react-native";

import { BarChart } from "@/components/charts/BarChart";
import {
  Appear,
  AppText,
  Button,
  EmptyState,
  IconButton,
  Screen,
  ScreenHeader,
  SectionLabel,
  SegmentedControl,
} from "@/components/ui";
import { Colors, Spacing, tabular } from "@/constants/theme";
import { useActiveWorkout } from "@/features/active-workout/use-active-workout";
import { useStartWorkout } from "@/features/active-workout/use-start-workout";
import { useWeeklyGoal } from "@/features/goals/hooks";
import { WeekGoal } from "@/features/goals/WeekGoal";
import { useProfile } from "@/features/profile/hooks";
import { usePreferences } from "@/features/profile/PreferencesProvider";
import { FollowingFeed } from "@/features/social/FollowingFeed";
import { useWorkouts } from "@/features/workouts/hooks";
import { summariseWorkout } from "@/features/workouts/summary";
import { WorkoutCard } from "@/features/workouts/WorkoutCard";
import { formatAxisDates, todayLabel } from "@/lib/dates";

const PAGE_SIZE = 15;
const CHART_WEEKS = 8;

type Tab = "you" | "following";

function greeting(now: Date = new Date()): string {
  const hour = now.getHours();
  if (hour < 5) return "Hey";
  if (hour < 12) return "Morning";
  if (hour < 18) return "Afternoon";
  return "Evening";
}

const TABS = [
  { value: "you", label: "You" },
  { value: "following", label: "Friends" },
] as const;

export default function FeedScreen() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("you");
  const profile = useProfile();

  const header = (
    <View style={styles.header}>
      <ScreenHeader
        subtitle={todayLabel()}
        title={profile?.firstName ? `${greeting()}, ${profile.firstName}` : "GripLog"}
        right={
          <>
            <IconButton
              icon={UserPlus}
              label="Find friends"
              onPress={() => router.push("/people")}
            />
            <IconButton icon={Settings} label="Settings" onPress={() => router.push("/settings")} />
          </>
        }
      />
      <SegmentedControl options={TABS} value={tab} onChange={setTab} />
    </View>
  );

  return (
    <Screen>
      {tab === "you" ? <MyFeed header={header} /> : <FollowingFeed header={header} />}
    </Screen>
  );
}

function MyFeed({ header }: { header: ReactElement }) {
  const router = useRouter();
  const { unit } = usePreferences();
  const workouts = useWorkouts();
  const hasActiveWorkout = useActiveWorkout((state) => state.workout !== null);
  const { startEmpty, resume } = useStartWorkout();
  const [visible, setVisible] = useState(PAGE_SIZE);

  const summaries = workouts.map((workout) => ({ workout, summary: summariseWorkout(workout) }));
  const weeks = weeklyBuckets(
    summaries.map(({ workout, summary }) => ({
      startedAt: workout.startedAt,
      volumeKg: summary.volumeKg,
      durationSeconds: summary.durationSeconds,
    })),
    CHART_WEEKS,
  );
  const thisWeek = weeks.at(-1);
  const average = weeks.reduce((sum, week) => sum + week.volumeKg, 0) / weeks.length;
  const axis = formatAxisDates(weeks.map((week) => week.weekStart));
  const goal = useWeeklyGoal(workouts.map((w) => w.startedAt));

  return (
    <FlatList
      data={summaries.slice(0, visible)}
      keyExtractor={(item) => item.workout.id}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      onEndReached={() => setVisible((count) => count + PAGE_SIZE)}
      onEndReachedThreshold={0.5}
      ListHeaderComponent={
        <View style={styles.sections}>
          {header}

          <WeekGoal goal={goal} onPress={() => router.push("/goals")} />

          <View style={styles.section}>
            <SectionLabel
              right={
                <AppText variant="label" color={Colors.muted}>
                  Last {CHART_WEEKS} weeks
                </AppText>
              }
            >
              Volume
            </SectionLabel>
            <View>
              <View style={styles.figure}>
                <AppText variant="number">
                  {formatNumber(toDisplayWeight(thisWeek?.volumeKg ?? 0, unit), 0)}
                </AppText>
                <AppText color={Colors.muted}>{unit} this week</AppText>
              </View>
              <AppText variant="label" color={Colors.muted} style={tabular}>
                Weekly average {formatNumber(toDisplayWeight(average, unit), 0)} {unit}
              </AppText>
            </View>
            <BarChart
              height={88}
              highlightKey={thisWeek?.weekStart.toISOString()}
              data={weeks.map((week, index) => ({
                key: week.weekStart.toISOString(),
                label: axis[index] ?? "",
                value: week.volumeKg,
              }))}
            />
          </View>

          {hasActiveWorkout ? (
            <Button label="Resume workout" icon={Play} size="lg" onPress={resume} />
          ) : (
            <Button
              label="Start workout"
              icon={Play}
              size="lg"
              onPress={startEmpty}
              testID="start-workout"
            />
          )}

          {workouts.length > 0 ? (
            <SectionLabel
              right={
                <AppText variant="label" color={Colors.muted}>
                  {workouts.length} total
                </AppText>
              }
            >
              Your workouts
            </SectionLabel>
          ) : null}
        </View>
      }
      renderItem={({ item, index }) => (
        <Appear index={index}>
          <WorkoutCard
            title={item.workout.title}
            startedAt={item.workout.startedAt}
            summary={item.summary}
            unit={unit}
            photoUri={item.workout.photos[0]?.uri}
            onPress={() => router.push(`/workouts/${item.workout.id}`)}
          />
        </Appear>
      )}
      ListEmptyComponent={
        <EmptyState
          title="No workouts yet"
          message="Log your first session, or bring your whole history over from Hevy."
          action={
            <Button
              label="Import from Hevy"
              icon={Upload}
              variant="secondary"
              onPress={() => router.push("/import")}
            />
          }
        />
      }
      ListFooterComponent={
        visible < summaries.length ? (
          <AppText variant="label" color={Colors.muted} align="center">
            Loading more…
          </AppText>
        ) : null
      }
    />
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: Spacing.gutter,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xxl,
    gap: Spacing.md,
  },
  header: {
    gap: Spacing.lg,
  },
  sections: {
    gap: Spacing.xxl,
  },
  section: {
    gap: Spacing.md,
  },
  figure: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
  },
});
