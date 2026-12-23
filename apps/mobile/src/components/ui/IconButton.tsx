import type { LucideIcon } from "lucide-react-native";
import { StyleSheet } from "react-native";

import { Colors, Radii } from "@/constants/theme";

import { PressableScale } from "./PressableScale";

const BACKGROUNDS = {
  plain: { idle: "rgba(28, 28, 31, 0)", pressed: Colors.surfaceRaised },
  // Only where the button sits on a picture and needs a backing.
  surface: { idle: Colors.surfaceRaised, pressed: Colors.surfaceAlt },
} as const;

type IconButtonProps = {
  icon: LucideIcon;
  onPress: () => void;
  label: string;
  tone?: "plain" | "surface";
  size?: number;
  testID?: string;
};

export function IconButton({
  icon: Icon,
  onPress,
  label,
  tone = "plain",
  size = 44,
  testID,
}: IconButtonProps) {
  return (
    <PressableScale
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={size < 44 ? (44 - size) / 2 : 0}
      scaleTo={0.88}
      background={BACKGROUNDS[tone]}
      style={[styles.base, { width: size, height: size }]}
    >
      <Icon color={Colors.text} size={Math.round(size * 0.5)} strokeWidth={2} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: Radii.pill,
  },
});
