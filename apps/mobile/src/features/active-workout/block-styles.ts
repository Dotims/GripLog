import { StyleSheet } from "react-native";

import { Colors, Radii, Spacing } from "@/constants/theme";

/** One exercise with its sets, in the active workout and in the routine editor. */
export const blockStyles = StyleSheet.create({
  block: {
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: Colors.hairline,
  },
  // Runs down the left edge of a superset: one bar per group, joined across its exercises.
  stripe: {
    position: "absolute",
    left: 0,
    top: -1,
    bottom: 0,
    width: 3,
    backgroundColor: Colors.faint,
  },
  stripeFirst: {
    top: Spacing.lg,
  },
  stripeLast: {
    bottom: Spacing.md,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    paddingHorizontal: Spacing.gutter,
  },
  titleArea: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
  },
  thumb: {
    width: 44,
    height: 44,
    borderRadius: Radii.sm,
  },
  title: {
    flex: 1,
    gap: 2,
  },
  menuButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    marginRight: -10,
  },
  rest: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    minHeight: 36,
    marginHorizontal: Spacing.gutter,
  },
  tableHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    paddingHorizontal: Spacing.gutter,
    paddingBottom: 4,
  },
  flex: {
    flex: 1,
  },
  addSet: {
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: Spacing.gutter,
  },
  // Stretched across the row: Android cut a hugging label to "Add".
  addSetLabel: {
    alignSelf: "stretch",
  },
  pressed: {
    opacity: 0.6,
  },
});
