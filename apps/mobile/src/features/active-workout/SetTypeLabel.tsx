import { Pressable, StyleSheet } from "react-native";

import { AppText } from "@/components/ui";
import { Colors, Radii } from "@/constants/theme";

export const SET_TYPE_LABELS = {
  normal: "Normal set",
  warmup: "Warm-up",
  dropset: "Drop set",
  failure: "To failure",
} as const;

export const SET_TYPE_NAMES = {
  normal: "Set",
  warmup: "Warm-up set",
  dropset: "Drop set",
  failure: "Failure set",
} as const;

export const SET_LABEL_WIDTH = 34;

type SetTypeLabelProps = {
  /** "1", "2", or the letter of a special set: W, D, F. */
  label: string;
  onPress: () => void;
  accessibilityLabel: string;
};

/** The set number in a row; tapping it opens the set type menu. */
export function SetTypeLabel({ label, onPress, accessibilityLabel }: SetTypeLabelProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={{ top: 7, bottom: 7, left: 5, right: 5 }}
      style={({ pressed }) => [styles.label, pressed && styles.pressed]}
    >
      <AppText variant="bold" style={styles.text}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  label: {
    width: SET_LABEL_WIDTH,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.surfaceRaised,
    borderRadius: Radii.sm,
    borderCurve: "continuous",
  },
  pressed: {
    backgroundColor: Colors.surfaceAlt,
  },
  text: {
    fontSize: 14,
  },
});
