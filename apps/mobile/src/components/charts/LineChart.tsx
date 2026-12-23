import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import Svg, { Circle, Line, Path } from "react-native-svg";

import { AppText } from "@/components/ui";
import { Colors } from "@/constants/theme";

export type LinePoint = { key: string; value: number; label: string };

type LineChartProps = {
  points: readonly LinePoint[];
  height?: number;
  formatValue: (value: number) => string;
};

const PADDING = 12;

export function LineChart({ points, height = 170, formatValue }: LineChartProps) {
  const [width, setWidth] = useState(0);
  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;

  const x = (index: number) =>
    points.length === 1
      ? width / 2
      : PADDING + (index / (points.length - 1)) * (width - PADDING * 2);
  const y = (value: number) => PADDING + (1 - (value - min) / span) * (height - PADDING * 2);
  const line = points
    .map((point, index) => `${index === 0 ? "M" : "L"}${x(index)},${y(point.value)}`)
    .join(" ");
  const last = points.at(-1);

  return (
    <View
      style={styles.wrapper}
      accessible
      accessibilityRole="image"
      accessibilityLabel={
        last
          ? `Chart of ${points.length} sessions, from ${formatValue(min)} to ${formatValue(max)}. Latest ${formatValue(last.value)}.`
          : undefined
      }
    >
      <View style={styles.header}>
        <AppText variant="label" color={Colors.muted}>
          Low {formatValue(min)}
        </AppText>
        <AppText variant="label" color={Colors.muted}>
          High {formatValue(max)}
        </AppText>
      </View>
      <View style={{ height }} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        {width > 0 && last ? (
          <Animated.View entering={FadeIn.duration(250)}>
            <Svg width={width} height={height}>
              {[0.25, 0.5, 0.75].map((fraction) => (
                <Line
                  key={fraction}
                  x1={0}
                  x2={width}
                  y1={height * fraction}
                  y2={height * fraction}
                  stroke={Colors.hairline}
                  strokeWidth={1}
                />
              ))}
              <Path
                d={line}
                fill="none"
                stroke={Colors.text}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {/* The newest session is the one point in the accent. */}
              <Circle
                cx={x(points.length - 1)}
                cy={y(last.value)}
                r={5}
                fill={Colors.accent}
                stroke={Colors.background}
                strokeWidth={2}
              />
            </Svg>
          </Animated.View>
        ) : null}
      </View>
      <View style={styles.header}>
        <AppText variant="caption" color={Colors.muted}>
          {points[0]?.label}
        </AppText>
        <AppText variant="caption" color={Colors.muted}>
          {last?.label}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 8,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
});
