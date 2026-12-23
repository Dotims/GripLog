import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Body from "react-native-body-highlighter";

import { Colors } from "@/constants/theme";

import { bestSide, type WorkedMuscle } from "./muscles";

// Greys, not the accent: the main work is the lightest, helpers sit between it and the body.
export const MUSCLE_COLORS = { body: "#2A2A2F", helper: "#77777F", main: Colors.text } as const;
const INTENSITY = [MUSCLE_COLORS.helper, MUSCLE_COLORS.main] as const;
const BODY = MUSCLE_COLORS.body;

/** The drawing is 200 by 400 points at scale 1. */
const BASE_HEIGHT = 400;

type MuscleMapProps = {
  muscles: readonly WorkedMuscle[];
  height: number;
  /** Both views side by side, or only the one that shows the most work. */
  sides?: "both" | "best";
  style?: StyleProp<ViewStyle>;
};

export function MuscleMap({ muscles, height, sides = "both", style }: MuscleMapProps) {
  const scale = height / BASE_HEIGHT;
  const views = sides === "both" ? (["front", "back"] as const) : [bestSide(muscles)];
  // The head is drawn in its own light colour; keep the whole figure one tone.
  const data = [
    { slug: "head" as const, styles: { fill: BODY } },
    ...muscles.map(({ slug, intensity }) => ({ slug, intensity })),
  ];

  return (
    <View style={[styles.row, style]} pointerEvents="none" accessible={false}>
      {views.map((side) => (
        <Body
          key={side}
          data={data}
          side={side}
          scale={scale}
          colors={INTENSITY}
          border="none"
          defaultFill={BODY}
          hiddenParts={["hair"]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
});
