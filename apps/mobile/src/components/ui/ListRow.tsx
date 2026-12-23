import { ChevronRight } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Colors, Spacing } from "@/constants/theme";

import { AppText } from "./AppText";

type ListRowProps = {
  title: string;
  detail?: string;
  left?: ReactNode;
  /** Replaces the chevron. */
  right?: ReactNode;
  onPress?: () => void;
  /** A line above the row; leave it off the first row of a group. */
  divider?: boolean;
  accessibilityLabel?: string;
  testID?: string;
};

/** A row in a plain list: rows are separated by a hairline, not boxed. */
export function ListRow({
  title,
  detail,
  left,
  right,
  onPress,
  divider = true,
  accessibilityLabel,
  testID,
}: ListRowProps) {
  const body = (
    <>
      {left}
      <View style={styles.text}>
        <AppText variant="bold" numberOfLines={2}>
          {title}
        </AppText>
        {detail ? (
          <AppText variant="label" color={Colors.muted}>
            {detail}
          </AppText>
        ) : null}
      </View>
      {right ?? (onPress ? <ChevronRight color={Colors.muted} size={18} strokeWidth={2} /> : null)}
    </>
  );

  if (!onPress) {
    return (
      <View style={[styles.row, divider && styles.divider]} testID={testID}>
        {body}
      </View>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      testID={testID}
      style={({ pressed }) => [styles.row, divider && styles.divider, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    minHeight: 52,
    paddingVertical: Spacing.md,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: Colors.hairline,
  },
  pressed: {
    opacity: 0.6,
  },
  text: {
    flex: 1,
    gap: 2,
  },
});
