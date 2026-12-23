import { StyleSheet, View } from "react-native";

import { AppText, SectionLabel } from "@/components/ui";
import { Colors, Spacing } from "@/constants/theme";

import { MUSCLE_COLORS, MuscleMap } from "./MuscleMap";
import { muscleNames, type WorkedMuscle } from "./muscles";

/** The body map with a legend that names the muscles, so the picture is not the only clue. */
export function MusclesWorked({ muscles }: { muscles: readonly WorkedMuscle[] }) {
  const main = muscleNames(muscles, 2);
  const helpers = muscleNames(muscles, 1);

  return (
    <View
      style={styles.section}
      accessible
      accessibilityLabel={`Muscles worked. Main work: ${main || "none"}. ${helpers ? `Helpers: ${helpers}.` : ""}`}
    >
      <SectionLabel>Muscles worked</SectionLabel>
      <MuscleMap muscles={muscles} height={230} />
      <View style={styles.legend}>
        {main ? <LegendRow color={MUSCLE_COLORS.main} label="Main work" names={main} /> : null}
        {helpers ? (
          <LegendRow color={MUSCLE_COLORS.helper} label="Helpers" names={helpers} />
        ) : null}
      </View>
    </View>
  );
}

function LegendRow({ color, label, names }: { color: string; label: string; names: string }) {
  return (
    <View style={styles.legendRow}>
      <View style={[styles.swatch, { backgroundColor: color }]} />
      <AppText variant="label" color={Colors.muted} style={styles.legendLabel}>
        {label}
      </AppText>
      <AppText variant="label" style={styles.flex}>
        {names}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.md,
  },
  legend: {
    gap: Spacing.xs,
  },
  legendRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: Spacing.sm,
  },
  swatch: {
    width: 10,
    height: 10,
    borderRadius: 2,
  },
  legendLabel: {
    width: 72,
  },
  flex: {
    flex: 1,
  },
});
