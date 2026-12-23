import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { Colors, Spacing } from "@/constants/theme";

import { AppText } from "./AppText";

type EmptyStateProps = {
  title: string;
  message: string;
  action?: ReactNode;
};

/** A sentence and, where it helps, the action that fills the screen. */
export function EmptyState({ title, message, action }: EmptyStateProps) {
  return (
    <View style={styles.box}>
      <AppText variant="heading">{title}</AppText>
      <AppText color={Colors.muted}>{message}</AppText>
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: Spacing.xs,
    paddingVertical: Spacing.xl,
  },
  action: {
    marginTop: Spacing.md,
    alignSelf: "flex-start",
  },
});
