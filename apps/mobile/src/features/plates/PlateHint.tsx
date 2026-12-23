import { formatNumber, toDisplayWeight, type WeightUnit } from "@griplog/core";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui";
import { Colors, Spacing } from "@/constants/theme";
import { useExercise } from "@/features/exercises/hooks";

import { PlateBar } from "./PlateBar";
import { describeLoad, plateLoad } from "./plates";

type PlateHintProps = {
  exerciseId: string;
  /** The weight about to be lifted; null when it is not known yet. */
  weightKg: number | null;
  unit: WeightUnit;
};

/** For a barbell lift: the bar as it should be loaded, and the plates in words. */
export function PlateHint({ exerciseId, weightKg, unit }: PlateHintProps) {
  const exercise = useExercise(exerciseId);
  if (exercise?.equipment !== "barbell" || weightKg === null) return null;
  const total = toDisplayWeight(weightKg, unit);
  const load = plateLoad(total, unit);
  if (!load) return null;
  const words = describeLoad(load, unit);

  return (
    <View style={styles.row}>
      <PlateBar load={load} unit={unit} />
      <AppText variant="label" color={Colors.muted} numberOfLines={1} style={styles.text}>
        {load.perSide.length === 0 ? words : `${formatNumber(total)} ${unit} · ${words}`}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    minHeight: 32,
    paddingHorizontal: Spacing.gutter,
    marginBottom: Spacing.sm,
  },
  text: {
    flex: 1,
  },
});
