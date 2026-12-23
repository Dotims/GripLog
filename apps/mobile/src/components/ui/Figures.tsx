import { StyleSheet, View } from "react-native";

import { Colors, Spacing } from "@/constants/theme";

import { AppText } from "./AppText";

export type Figure = { label: string; value: string; unit?: string };

/** The numbers of a detail screen, large, once, at the top. Lists use a single line instead. */
export function Figures({ items }: { items: readonly Figure[] }) {
  return (
    <View style={styles.row}>
      {items.map((item) => (
        <View
          key={item.label}
          accessible
          accessibilityLabel={`${item.label}: ${item.value} ${item.unit ?? ""}`}
        >
          <View style={styles.value}>
            <AppText variant="number">{item.value}</AppText>
            {item.unit ? <AppText color={Colors.muted}>{item.unit}</AppText> : null}
          </View>
          <AppText variant="label" color={Colors.muted}>
            {item.label}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // Natural widths: a long volume never squeezes into a third of the screen.
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: Spacing.xl,
    rowGap: Spacing.md,
  },
  value: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 4,
  },
});
