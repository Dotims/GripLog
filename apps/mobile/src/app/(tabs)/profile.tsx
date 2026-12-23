import { formatDuration, formatNumber, toDisplayWeight, weeklyBuckets } from "@griplog/core";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Camera, Settings, Upload } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BarChart } from "@/components/charts/BarChart";
import {
  AppText,
  Button,
  IconButton,
  ListRow,
  Screen,
  SectionLabel,
  SegmentedControl,
} from "@/components/ui";
import { Colors, Spacing } from "@/constants/theme";
import { useDatabase } from "@/db/DatabaseProvider";
import { workoutPhotos, workouts as workoutsTable } from "@/db/schema";
import { useLiveQuery } from "@/db/use-live-query";
import { useLiftGoal } from "@/features/goals/hooks";
import { LiftGoal } from "@/features/goals/LiftGoal";
import { musclesWorked } from "@/features/muscles/muscles";
import { Avatar } from "@/features/profile/Avatar";
import { initials, pickAvatar } from "@/features/profile/avatar";
import { ProfileCover } from "@/features/profile/ProfileCover";
import { useProfile } from "@/features/profile/hooks";
import { usePreferences } from "@/features/profile/PreferencesProvider";
import { updateProfile } from "@/features/profile/repository";
import { useWorkouts } from "@/features/workouts/hooks";
import { recentPhotosQuery } from "@/features/workouts/photos";
import { summariseWorkout, summaryLine } from "@/features/workouts/summary";
import { WorkoutThumb } from "@/features/workouts/WorkoutThumb";
import { formatAxisDates, formatRelativeDay } from "@/lib/dates";

type Metric = "volume" | "workouts" | "duration";

const METRICS = [
  { value: "volume", label: "Volume" },
  { value: "workouts", label: "Workouts" },
  { value: "duration", label: "Time" },
] as const;

const CHART_WEEKS = 12;
const RECENT = 8;
const COVER_HEIGHT = 170;
const AVATAR = 92;

export default function ProfileScreen() {
  const router = useRouter();
  const db = useDatabase();
  const { top } = useSafeAreaInsets();
  const profile = useProfile();
  const { unit } = usePreferences();
  const workouts = useWorkouts();
  const goal = useLiftGoal();
  const photos = useLiveQuery(() => recentPhotosQuery(db, 3).all(), [workoutPhotos, workoutsTable]);
  const [metric, setMetric] = useState<Metric>("volume");

  const summaries = workouts.map((workout) => ({ workout, summary: summariseWorkout(workout) }));
  const totals = summaries.reduce(
    (sum, { summary }) => ({
      seconds: sum.seconds + summary.durationSeconds,
      records: sum.records + summary.records,
    }),
    { seconds: 0, records: 0 },
  );
  const weeks = weeklyBuckets(
    summaries.map(({ workout, summary }) => ({
      startedAt: workout.startedAt,
      volumeKg: summary.volumeKg,
      durationSeconds: summary.durationSeconds,
    })),
    CHART_WEEKS,
  );

  const firstName = profile?.firstName ?? "";
  const lastName = profile?.lastName ?? "";
  const name = `${firstName} ${lastName}`.trim() || "Athlete";

  const changeAvatar = async () => {
    const uri = await pickAvatar();
    if (uri) updateProfile(db, { avatarUri: uri });
  };

  const chartTotal =
    metric === "volume"
      ? {
          value: formatNumber(
            toDisplayWeight(
              weeks.reduce((sum, week) => sum + week.volumeKg, 0),
              unit,
            ),
            0,
          ),
          unit,
        }
      : metric === "workouts"
        ? { value: String(weeks.reduce((sum, week) => sum + week.workouts, 0)), unit: "workouts" }
        : {
            value: formatDuration(weeks.reduce((sum, week) => sum + week.durationSeconds, 0)),
            unit: "",
          };
  const axis = formatAxisDates(
    weeks.map((week) => week.weekStart),
    true,
  );

  return (
    <View style={styles.root}>
      <Screen scroll edges={[]} contentContainerStyle={styles.content}>
        <View style={styles.coverBleed}>
          <ProfileCover
            height={COVER_HEIGHT + top}
            topInset={top}
            photos={photos ?? []}
            startedAt={workouts.map((w) => w.startedAt)}
            onOpenWorkout={(id) => router.push(`/workouts/${id}`)}
            actions={
              <IconButton
                icon={Settings}
                label="Settings"
                tone="surface"
                onPress={() => router.push("/settings")}
              />
            }
          />
        </View>

        <View style={styles.intro}>
          <View style={styles.identity}>
            <Pressable
              onPress={changeAvatar}
              accessibilityRole="button"
              // Without a photo the initials are on the button, so they are in its name too.
              accessibilityLabel={
                profile?.avatarUri
                  ? "Change profile photo"
                  : `${initials(firstName, lastName)}, change profile photo`
              }
              style={styles.avatarRing}
            >
              <Avatar
                uri={profile?.avatarUri ?? null}
                initials={initials(firstName, lastName)}
                size={AVATAR}
              />
              <View style={styles.camera}>
                <Camera color={Colors.text} size={13} strokeWidth={2} />
              </View>
            </Pressable>
            <Button
              label="Edit profile"
              size="sm"
              variant="secondary"
              onPress={() => router.push("/settings")}
            />
          </View>

          <View style={styles.bio}>
            <AppText
              variant="display"
              numberOfLines={1}
              adjustsFontSizeToFit
              accessibilityRole="header"
            >
              {name}
            </AppText>
            <AppText color={profile?.bio ? Colors.text : Colors.muted} numberOfLines={3}>
              {profile?.bio || "Add a short bio and your name in settings."}
            </AppText>
            <AppText variant="label" color={Colors.muted}>
              {workouts.length} {workouts.length === 1 ? "workout" : "workouts"} ·{" "}
              {formatNumber(totals.seconds / 3600, 0)} hours · {totals.records}{" "}
              {totals.records === 1 ? "record" : "records"}
            </AppText>
          </View>
        </View>

        <View style={styles.section}>
          <SectionLabel>Chasing</SectionLabel>
          {goal ? (
            <LiftGoal goal={goal} unit={unit} onPress={() => router.push("/goals")} />
          ) : (
            <ListRow
              title="Set a lift goal"
              detail="Pick a lift and a weight; see how far you are and when you will get there."
              divider={false}
              onPress={() => router.push("/goals")}
            />
          )}
        </View>

        <View style={styles.section}>
          <SectionLabel>Last 12 weeks</SectionLabel>
          <SegmentedControl options={METRICS} value={metric} onChange={setMetric} />
          <View style={styles.total}>
            <AppText variant="number">{chartTotal.value}</AppText>
            {chartTotal.unit ? <AppText color={Colors.muted}>{chartTotal.unit}</AppText> : null}
          </View>
          <BarChart
            height={110}
            highlightKey={weeks.at(-1)?.weekStart.toISOString()}
            data={weeks.map((week, index) => ({
              key: week.weekStart.toISOString(),
              label: axis[index] ?? "",
              value:
                metric === "volume"
                  ? week.volumeKg
                  : metric === "workouts"
                    ? week.workouts
                    : week.durationSeconds,
            }))}
          />
        </View>

        <View style={styles.section}>
          <SectionLabel>Recent workouts</SectionLabel>
          {summaries.length === 0 ? (
            <Button
              label="Import from Hevy"
              icon={Upload}
              variant="secondary"
              onPress={() => router.push("/import")}
            />
          ) : (
            <View>
              {summaries.slice(0, RECENT).map(({ workout, summary }, index) => (
                <Pressable
                  key={workout.id}
                  onPress={() => router.push(`/workouts/${workout.id}`)}
                  accessibilityRole="button"
                  accessibilityLabel={`${workout.title}, ${formatRelativeDay(workout.startedAt)}, ${summaryLine(summary, unit)}`}
                  style={({ pressed }) => [
                    styles.row,
                    index > 0 && styles.divider,
                    pressed && styles.pressed,
                  ]}
                >
                  <WorkoutThumb
                    photoUri={workout.photos[0]?.uri}
                    muscles={musclesWorked(
                      workout.exercises.map((e) => ({
                        primaryMuscles: e.exercise.primaryMuscles,
                        secondaryMuscles: e.exercise.secondaryMuscles,
                        sets: e.sets.length,
                      })),
                    )}
                  />
                  <View style={styles.flex}>
                    <View style={styles.rowTitle}>
                      <AppText variant="bold" numberOfLines={1} style={styles.flex}>
                        {workout.title}
                      </AppText>
                      <AppText variant="label" color={Colors.muted}>
                        {formatRelativeDay(workout.startedAt)}
                      </AppText>
                    </View>
                    <AppText variant="label" color={Colors.muted}>
                      {summaryLine(summary, unit)}
                    </AppText>
                  </View>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </Screen>
      {/* Content scrolls under the status bar; a fade keeps the clock readable. */}
      <LinearGradient
        pointerEvents="none"
        colors={[Colors.background, "transparent"]}
        style={[styles.statusScrim, { height: top + Spacing.sm }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    gap: Spacing.xxl,
  },
  statusScrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
  },
  coverBleed: {
    marginTop: -Spacing.lg,
    marginHorizontal: -Spacing.gutter,
  },
  intro: {
    gap: Spacing.md,
    marginTop: -AVATAR / 2 - Spacing.xxl,
  },
  identity: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  avatarRing: {
    padding: 4,
    marginLeft: -4,
    borderRadius: 999,
    backgroundColor: Colors.background,
  },
  camera: {
    position: "absolute",
    right: 2,
    bottom: 2,
    padding: 6,
    backgroundColor: Colors.surfaceAlt,
    borderWidth: 3,
    borderColor: Colors.background,
    borderRadius: 999,
  },
  bio: {
    gap: 4,
  },
  section: {
    gap: Spacing.md,
  },
  total: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  rowTitle: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: Spacing.sm,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: Colors.hairline,
  },
  pressed: {
    opacity: 0.6,
  },
  flex: {
    flex: 1,
  },
});
