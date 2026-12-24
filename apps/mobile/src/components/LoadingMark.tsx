import { StyleSheet, View } from "react-native";
import Animated, { cubicBezier, useReducedMotion } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

import { Colors } from "@/constants/theme";

const SIZE = { width: 97, height: 80 };
const VIEW = `0 0 ${SIZE.width} ${SIZE.height}`;

const FINGERS = [
  "M0 18.88c0-8.08 3.52-11.88 11-11.88c7.48 0 11 3.8 11 11.88v49.24c0 8.08-3.52 11.88-11 11.88c-7.48 0-11-3.8-11-11.88z",
  "M25 11.88c0-8.08 3.52-11.88 11-11.88c7.48 0 11 3.8 11 11.88v56.24c0 8.08-3.52 11.88-11 11.88c-7.48 0-11-3.8-11-11.88z",
  "M50 14.88c0-8.08 3.52-11.88 11-11.88c7.48 0 11 3.8 11 11.88v52.24c0 8.08-3.52 11.88-11 11.88c-7.48 0-11-3.8-11-11.88z",
  "M75 23.38c0-8.08 3.52-11.88 11-11.88c7.48 0 11 3.8 11 11.88v38.24c0 8.08-3.52 11.88-11 11.88c-7.48 0-11-3.8-11-11.88z",
];
const THUMB =
  "M0 69.5v-13.74q0-1.75 1.64-2.35q5.16-1.88 14.62-5.63q15.98-6.31 23.98-8.9q7.05-2.29 21.81-5.97q13.64-3.4 19.66-5.35q3.69-1.2 7.35 .08q3.66 1.29 5.79 4.53q2.14 3.24 1.87 7.11q-.26 3.87-2.81 6.79q-2.56 2.92-6.36 3.7l-17.71 3.62l-10.34 2.11q-10.86 2.22-20.37 7.85q-5.53 3.28-13.88 10.15q-5.38 4.42-8.12 6.12q-.61 .38-1.32 .38h-5.31q-4.35 0-7.42-3.08q-3.08-3.07-3.08-7.42zM82.45 32.77c-1.09 .29-2.02 1-2.59 1.97c-.57 .98-.72 2.14-.44 3.23l1.02 3.86c.29 1.09 .99 2.03 1.97 2.59c.97 .57 2.13 .73 3.22 .44l3.87-1.02c1.6-.42 2.97-1.46 3.81-2.89c.83-1.43 1.07-3.14 .64-4.74c-.42-1.6-1.46-2.97-2.89-3.81c-1.43-.83-3.14-1.07-4.74-.64z";
/** The thumb's outline a little wider, drawn in the background colour: it parts the thumb from the fingers. */
const GAP =
  "M-3 69.5v-13.74q0-3.85 3.61-5.17q5.12-1.87 14.55-5.6q16.06-6.35 24.16-8.97q7.14-2.31 22-6.02q13.54-3.38 19.47-5.3l33.3-10.77l8.35 31.77l-34.29 7.01l-17.71 3.62l-10.34 2.11q-10.36 2.12-19.44 7.5q-5.33 3.16-13.5 9.88q-5.54 4.55-8.45 6.35q-1.33 .83-2.9 .83h-5.31q-5.59 0-9.54-3.95q-3.96-3.96-3.96-9.55z";

/** Along the thumb's own direction, the way the fifth stroke of a tally crosses the other four. */
const strike = {
  animationName: { from: { transform: [{ translateX: -SIZE.width }, { translateY: 30 }] } },
  animationDuration: 380,
  animationTimingFunction: cubicBezier(0.2, 0.7, 0.2, 1),
};

/**
 * The logo closing into a fist. The page has drawn the four fingers while the app was downloading
 * (public/index.html); the thumb arrives with the app.
 */
export function LoadingMark() {
  const reducedMotion = useReducedMotion();
  return (
    <View style={SIZE}>
      <Svg viewBox={VIEW} style={StyleSheet.absoluteFill}>
        {FINGERS.map((finger) => (
          <Path key={finger} d={finger} fill={Colors.text} />
        ))}
      </Svg>
      <View style={styles.window}>
        <Animated.View style={[StyleSheet.absoluteFill, reducedMotion ? null : strike]}>
          <Svg viewBox={VIEW} style={StyleSheet.absoluteFill}>
            <Path d={GAP} fill={Colors.background} />
            <Path d={THUMB} fill={Colors.accent} />
          </Svg>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  /** Cuts off the part of the thumb that is still on its way in. */
  window: {
    ...StyleSheet.absoluteFill,
    overflow: "hidden",
  },
});
