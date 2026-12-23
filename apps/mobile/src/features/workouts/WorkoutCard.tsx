import type { WeightUnit } from "@griplog/core";
import { Image } from "expo-image";
import { Trophy } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText, Card } from "@/components/ui";
import { Colors, Fonts, Radii, Spacing, tabular } from "@/constants/theme";
import { formatRelativeDay, formatTime } from "@/lib/dates";

import { summaryLine, type WorkoutSummary } from "./summary";

const VISIBLE_EXERCISES = 3;

type WorkoutCardProps = {
  title: string;
  startedAt: string;
  summary: WorkoutSummary;
  unit: WeightUnit;
  author?: { name: string; initials: string };
  photoUri?: string | null;
  /** Optional: other people's workouts in the social feed have no detail screen. */
  onPress?: () => void;
  footer?: ReactNode;
};

export function WorkoutCard({
  title,
  startedAt,
  summary,
  unit,
  author,
  photoUri,
  onPress,
  footer,
}: WorkoutCardProps) {
  const hidden = summary.exercises.length - VISIBLE_EXERCISES;

  const body = (
    <>
      {author ? (
        <View style={styles.author}>
          <View style={styles.avatar}>
            <AppText variant="caption" style={styles.semibold}>
              {author.initials}
            </AppText>
          </View>
          <AppText variant="bold" numberOfLines={1} style={styles.flex}>
            {author.name}
          </AppText>
        </View>
      ) : null}

      <View style={styles.head}>
        <View style={styles.line}>
          <AppText variant="heading" numberOfLines={2} style={styles.flex}>
            {title}
          </AppText>
          <AppText variant="label" color={Colors.muted}>
            {formatRelativeDay(startedAt)} at {formatTime(startedAt)}
          </AppText>
        </View>
        <View style={styles.line}>
          <AppText variant="label" color={Colors.muted} style={[styles.flex, tabular]}>
            {summaryLine(summary, unit)}
          </AppText>
          {summary.records > 0 ? (
            <View style={styles.records}>
              <Trophy color={Colors.gold} size={13} strokeWidth={2.2} />
              <AppText variant="label" color={Colors.gold} style={styles.semibold}>
                {summary.records} {summary.records === 1 ? "PR" : "PRs"}
              </AppText>
            </View>
          ) : null}
        </View>
      </View>

      {photoUri ? (
        <Image
          source={{ uri: photoUri }}
          style={styles.photo}
          contentFit="cover"
          transition={200}
        />
      ) : null}

      <View>
        {summary.exercises.slice(0, VISIBLE_EXERCISES).map((exercise, index) => (
          <View key={`${exercise.name}-${index}`} style={styles.exerciseRow}>
            <AppText color={Colors.muted} style={[styles.sets, tabular]}>
              {exercise.sets} ×
            </AppText>
            <AppText numberOfLines={1} style={styles.flex}>
              {exercise.name}
            </AppText>
          </View>
        ))}
        {hidden > 0 ? (
          <AppText color={Colors.muted} style={styles.more}>
            and {hidden} more {hidden === 1 ? "exercise" : "exercises"}
          </AppText>
        ) : null}
      </View>
    </>
  );

  if (!footer) {
    return (
      <Card onPress={onPress} style={styles.card} accessibilityLabel={title}>
        {body}
      </Card>
    );
  }

  // The footer sits outside the pressable part: no button inside a button.
  return (
    <Card style={styles.card}>
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? "button" : undefined}
        accessibilityLabel={title}
        style={({ pressed }) => [styles.body, pressed && { opacity: 0.7 }]}
      >
        {body}
      </Pressable>
      <View style={styles.footer}>{footer}</View>
    </Card>
  );
}

const SETS_WIDTH = 34;

const styles = StyleSheet.create({
  card: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  body: {
    gap: Spacing.md,
  },
  footer: {
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.hairline,
  },
  author: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  avatar: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.surfaceAlt,
    borderRadius: Radii.pill,
  },
  semibold: {
    fontFamily: Fonts.semibold,
  },
  flex: {
    flex: 1,
  },
  head: {
    gap: 2,
  },
  line: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: Spacing.md,
  },
  records: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  photo: {
    width: "100%",
    aspectRatio: 16 / 10,
    borderRadius: Radii.sm,
    borderCurve: "continuous",
    backgroundColor: Colors.surfaceRaised,
  },
  exerciseRow: {
    flexDirection: "row",
    alignItems: "baseline",
  },
  sets: {
    width: SETS_WIDTH,
  },
  more: {
    marginLeft: SETS_WIDTH,
  },
});
