import { StyleSheet } from "react-native";

import { Colors, Radii } from "@/constants/theme";
import { toggled } from "@/lib/a11y";

import { AppText } from "./AppText";
import { PressableScale } from "./PressableScale";

type ChipProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
};

/** A filter you can tap. Facts that cannot be tapped are plain text, not chips. */
export function Chip({ label, selected, onPress }: ChipProps) {
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      {...toggled(selected)}
      hitSlop={{ top: 6, bottom: 6 }}
      scaleTo={0.94}
      style={[styles.chip, selected && styles.selected]}
    >
      <AppText
        variant="label"
        color={selected ? Colors.background : Colors.muted}
        numberOfLines={1}
        style={styles.text}
      >
        {label}
      </AppText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignSelf: "flex-start",
    borderRadius: Radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: Colors.surfaceRaised,
  },
  selected: {
    backgroundColor: Colors.text,
  },
  text: {
    textTransform: "capitalize",
  },
});
