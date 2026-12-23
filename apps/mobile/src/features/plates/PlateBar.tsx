import type { WeightUnit } from "@griplog/core";
import { View } from "react-native";
import Svg, { Rect } from "react-native-svg";

import { barDrawing, STEEL } from "./plate-drawing";
import type { PlateLoad } from "./plates";

type PlateBarProps = {
  load: PlateLoad;
  unit: WeightUnit;
  height?: number;
  /** The drawing is this wide and the shaft takes what the plates leave. Without it the shaft is short. */
  width?: number;
};

/** The bar as it looks loaded, heaviest plates next to the collars. */
export function PlateBar({ load, unit, height = 26, width }: PlateBarProps) {
  const { shapes, length, shaft, drawn, shrink, scale } = barDrawing(load, unit, height, width);
  const middle = height / 2;
  const rightStart = drawn - length;

  const sleeve = (x: number) => (
    <Rect
      x={x}
      y={middle - 2.5 * scale}
      width={length}
      height={5 * scale}
      rx={1.5 * scale}
      fill={STEEL}
    />
  );
  const end = (side: "left" | "right") =>
    shapes.map((shape, index) => (
      <Rect
        key={`${side}${index}`}
        x={side === "left" ? length - shape.x - shape.width : rightStart + shape.x}
        y={middle - shape.height / 2}
        width={shape.width}
        height={shape.height}
        rx={Math.min(2 * scale, shape.width / 2)}
        fill={shape.fill}
        stroke={shape.stroke}
        strokeWidth={shape.stroke ? 1 : 0}
      />
    ));

  return (
    // The plates are always written out beside the drawing, so a screen reader skips it.
    <View aria-hidden>
      <Svg width={drawn * shrink} height={height * shrink} viewBox={`0 0 ${drawn} ${height}`}>
        {/* The shaft, then the thicker sleeves the plates slide onto. */}
        <Rect x={length} y={middle - 1.5 * scale} width={shaft} height={3 * scale} fill={STEEL} />
        {sleeve(0)}
        {sleeve(rightStart)}
        {end("left")}
        {end("right")}
      </Svg>
    </View>
  );
}
