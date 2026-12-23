import type { TrackingType } from "@griplog/core";
import { Activity, Dumbbell, Timer, type LucideIcon } from "lucide-react-native";
import { useState } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { Picture } from "@/components/ui";
import { Colors, Radii } from "@/constants/theme";

import { animationUrl } from "./catalogue";

const ICONS: Record<TrackingType, LucideIcon> = {
  weight_reps: Dumbbell,
  reps: Dumbbell,
  duration: Timer,
  distance_duration: Activity,
};

type ExerciseImageProps = {
  /** Catalogue id; linked exercises show their ExerciseDB animation. */
  exerciseId?: string;
  name: string;
  trackingType?: TrackingType;
  /** Play the animation; lists show its first frame, the start position. */
  animated?: boolean;
  /** thumb: the square in a row. hero: the wide panel on top of the exercise screen. */
  variant?: "thumb" | "hero";
  style?: StyleProp<ViewStyle>;
};

/**
 * The pictures are drawings on white, so they always sit on the same light panel:
 * one size and radius per variant, empty while loading, a glyph when there is no picture.
 */
export function ExerciseImage({
  exerciseId,
  name,
  trackingType = "weight_reps",
  animated = false,
  variant = "thumb",
  style,
}: ExerciseImageProps) {
  const [failed, setFailed] = useState(false);
  const gif = exerciseId && !failed ? animationUrl(exerciseId) : undefined;
  const Icon = ICONS[trackingType];

  return (
    <View
      style={[styles.panel, variant === "hero" ? styles.hero : styles.thumb, style]}
      // A thumbnail sits beside the exercise's name and would only say it twice.
      {...(variant === "hero"
        ? ({ accessibilityRole: "image", accessibilityLabel: name } as const)
        : ({ "aria-hidden": true } as const))}
    >
      {gif ? (
        <Picture
          source={{ uri: gif }}
          style={StyleSheet.absoluteFill}
          contentFit="contain"
          cachePolicy="disk"
          autoplay={animated}
          transition={200}
          onError={() => setFailed(true)}
        />
      ) : (
        <Icon color={Colors.mediaInk} size={variant === "hero" ? 64 : 22} strokeWidth={1.8} />
      )}
      <View style={styles.shade} pointerEvents="none" />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    backgroundColor: Colors.media,
    borderCurve: "continuous",
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: Radii.sm,
  },
  hero: {
    width: "100%",
    aspectRatio: 4 / 3,
    borderRadius: Radii.md,
  },
  // Lies over picture and panel alike, so the white never glares on the dark screen.
  shade: {
    ...StyleSheet.absoluteFill,
    backgroundColor: Colors.mediaShade,
  },
});
