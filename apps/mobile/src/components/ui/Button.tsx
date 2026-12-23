import * as Haptics from "expo-haptics";
import type { LucideIcon } from "lucide-react-native";
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { Colors, Fonts, Radii } from "@/constants/theme";

import { AppText } from "./AppText";
import { PressableScale } from "./PressableScale";

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "ghost" | "danger" | "destructive";
  size?: "md" | "lg" | "sm";
  icon?: LucideIcon;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

const VARIANTS = {
  primary: { background: Colors.accent, pressed: Colors.accentPressed, ink: Colors.accentInk },
  secondary: { background: Colors.surfaceAlt, pressed: Colors.surfacePressed, ink: Colors.text },
  ghost: { background: "transparent", pressed: Colors.surfaceRaised, ink: Colors.muted },
  danger: { background: "transparent", pressed: Colors.surfaceRaised, ink: Colors.error },
  // The confirm button of a dialog that deletes: a button, but never the colour of the primary one.
  destructive: { background: Colors.surfaceAlt, pressed: Colors.surface, ink: Colors.error },
} as const;

// Minimum heights, so larger system text grows the button instead of being cut.
const SIZES = {
  sm: { minHeight: 36, paddingHorizontal: 14, fontSize: 14, icon: 16, radius: Radii.sm, slop: 4 },
  md: { minHeight: 48, paddingHorizontal: 18, fontSize: 15, icon: 18, radius: Radii.md, slop: 0 },
  lg: { minHeight: 52, paddingHorizontal: 22, fontSize: 16, icon: 20, radius: Radii.md, slop: 0 },
} as const;

export function Button({
  label,
  onPress,
  variant = "primary",
  size = "md",
  icon: Icon,
  loading = false,
  disabled = false,
  style,
  testID,
}: ButtonProps) {
  // Red is for an action you can take: a disabled primary button is grey.
  const look = variant === "primary" && disabled && !loading ? "secondary" : variant;
  const colors = VARIANTS[look];
  const metrics = SIZES[size];
  const inactive = disabled || loading;

  return (
    <PressableScale
      // Remount when the colours change, so the animated pressed colour starts fresh.
      key={look}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      hitSlop={metrics.slop}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPress();
      }}
      background={{ idle: colors.background, pressed: colors.pressed }}
      style={[
        styles.base,
        {
          minHeight: metrics.minHeight,
          paddingHorizontal: metrics.paddingHorizontal,
          borderRadius: metrics.radius,
        },
        inactive && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.ink} />
      ) : (
        <View style={styles.content}>
          {Icon ? <Icon color={colors.ink} size={metrics.icon} strokeWidth={2.2} /> : null}
          <AppText
            style={{ fontFamily: Fonts.semibold, fontSize: metrics.fontSize }}
            color={colors.ink}
          >
            {label}
          </AppText>
        </View>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 6,
    borderCurve: "continuous",
  },
  disabled: {
    opacity: 0.4,
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
});
