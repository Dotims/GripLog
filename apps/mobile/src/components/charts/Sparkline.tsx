import { View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import { Colors } from "@/constants/theme";

type SparklineProps = {
  /** Oldest first. */
  values: readonly number[];
  width?: number;
  height?: number;
  /** What a screen reader says in place of the drawing. Without it the drawing is skipped. */
  label?: string;
};

const PADDING = 3;

/** A trend at a glance: no axes, the newest point marked. */
export function Sparkline({ values, width = 56, height = 24, label }: SparklineProps) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const span = Math.max(...values) - min;
  const x = (index: number) => PADDING + (index / (values.length - 1)) * (width - PADDING * 2);
  // A flat series sits in the middle instead of on the floor.
  const y = (value: number) =>
    span === 0 ? height / 2 : PADDING + (1 - (value - min) / span) * (height - PADDING * 2);
  const line = values
    .map(
      (value, index) => `${index === 0 ? "M" : "L"}${x(index).toFixed(1)},${y(value).toFixed(1)}`,
    )
    .join(" ");

  return (
    <View
      {...(label
        ? ({ accessibilityRole: "image", accessibilityLabel: label } as const)
        : ({ "aria-hidden": true } as const))}
    >
      <Svg width={width} height={height}>
        <Path
          d={line}
          stroke={Colors.muted}
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <Circle cx={x(values.length - 1)} cy={y(values.at(-1) ?? min)} r={2.5} fill={Colors.text} />
      </Svg>
    </View>
  );
}
