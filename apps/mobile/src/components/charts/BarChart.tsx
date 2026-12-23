import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

import { AppText } from "@/components/ui";
import { Colors } from "@/constants/theme";

export type BarDatum = { key: string; label: string; value: number };

type BarChartProps = {
  data: readonly BarDatum[];
  height?: number;
  /** Key of the bar drawn in the accent colour. */
  highlightKey?: string;
};

function Bar({
  ratio,
  index,
  highlighted,
}: {
  ratio: number;
  index: number;
  highlighted: boolean;
}) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(index * 35, withTiming(ratio, { duration: 500 }));
  }, [index, progress, ratio]);

  const style = useAnimatedStyle(() => ({ height: `${Math.max(progress.value * 100, 2)}%` }));

  return (
    <Animated.View
      style={[
        styles.bar,
        style,
        { backgroundColor: highlighted ? Colors.accent : Colors.chartIdle },
      ]}
    />
  );
}

export function BarChart({ data, height = 120, highlightKey }: BarChartProps) {
  const max = Math.max(...data.map((d) => d.value), 0);

  return (
    <View style={styles.wrapper}>
      <View style={[styles.plot, { height }]}>
        {data.map((datum, index) => (
          <View key={datum.key} style={styles.column}>
            <Bar
              ratio={max > 0 ? datum.value / max : 0}
              index={index}
              highlighted={datum.key === highlightKey}
            />
          </View>
        ))}
      </View>
      <View style={styles.labels}>
        {data.map((datum) => (
          <View key={datum.key} style={styles.labelCell}>
            {datum.label ? (
              <AppText
                variant="caption"
                color={datum.key === highlightKey ? Colors.text : Colors.muted}
                numberOfLines={1}
                style={styles.label}
              >
                {datum.label}
              </AppText>
            ) : null}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 6,
  },
  plot: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 6,
  },
  column: {
    flex: 1,
    height: "100%",
    justifyContent: "flex-end",
  },
  bar: {
    width: "100%",
    borderRadius: 4,
  },
  labels: {
    flexDirection: "row",
    gap: 6,
    height: 16,
  },
  labelCell: {
    flex: 1,
  },
  // Starts at the bar's left edge and may run under the next, empty label.
  label: {
    position: "absolute",
    left: 0,
    top: 0,
    width: 64,
  },
});
