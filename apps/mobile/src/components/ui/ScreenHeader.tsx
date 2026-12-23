import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { Colors, Spacing } from "@/constants/theme";

import { AppText } from "./AppText";

type ScreenHeaderProps = {
  title: string;
  subtitle?: string;
  right?: ReactNode;
};

export function ScreenHeader({ title, subtitle, right }: ScreenHeaderProps) {
  return (
    <View>
      <View style={styles.row}>
        <AppText
          variant="display"
          accessibilityRole="header"
          numberOfLines={1}
          adjustsFontSizeToFit
          style={styles.title}
        >
          {title}
        </AppText>
        {right ? <View style={styles.right}>{right}</View> : null}
      </View>
      {subtitle ? <AppText color={Colors.muted}>{subtitle}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  title: {
    flex: 1,
  },
  // Icon buttons have their own padding: pull the last one back to the screen margin.
  right: {
    flexDirection: "row",
    marginRight: -10,
  },
});
