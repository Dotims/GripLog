import type { WeightUnit } from "@griplog/core";

import { BARBELL, type PlateLoad } from "./plates";

// The colours of competition plates, heaviest first, toned down so the red one is not read as the
// app's accent. Height is a share of the drawing, width is in points at height 32.
const LOOKS = [
  { fill: "#B8474B", height: 1, width: 8 },
  { fill: "#4A6FB5", height: 1, width: 7 },
  { fill: "#C9B04A", height: 0.88, width: 6 },
  { fill: "#4E9A6B", height: 0.76, width: 5 },
  { fill: "#D9D9DE", height: 0.58, width: 4 },
  // Black, so it gets an outline to stay visible on a dark screen.
  { fill: "#0A0A0B", height: 0.46, width: 4, stroke: "#8A8A93" },
  { fill: "#A3A6AF", height: 0.36, width: 3 },
] as const;

export const STEEL = "#77777F";
// More plates than a sleeve holds are not drawn; the text beside the bar still lists them.
const MAX_DRAWN = 10;

/** Pound plates take the look of the nearest kilogram plate: 45 lb is the blue 20 kg. */
function lookFor(plate: number, unit: WeightUnit) {
  const index = BARBELL[unit].plates.indexOf(plate) + (unit === "lb" ? 1 : 0);
  return LOOKS[index] ?? LOOKS[LOOKS.length - 1]!;
}

export type Shape = { x: number; width: number; height: number; fill: string; stroke?: string };

/** One end of the bar, from the collar at x = 0 outwards. */
function endShapes(load: PlateLoad, unit: WeightUnit, height: number) {
  const scale = height / 32;
  const gap = 1.5 * scale;
  const collar = 4 * scale;
  const shapes: Shape[] = [{ x: 0, width: collar, height: height * 0.34, fill: STEEL }];
  let x = collar + gap;
  for (const plate of load.perSide.slice(0, MAX_DRAWN)) {
    const look = lookFor(plate, unit);
    const width = look.width * scale;
    shapes.push({
      x,
      width,
      height: look.height * height,
      fill: look.fill,
      stroke: "stroke" in look ? look.stroke : undefined,
    });
    x += width + gap;
  }
  // The bare end of the sleeve past the last plate.
  return { shapes, length: x + 7 * scale };
}

/**
 * Where everything sits in a drawing of the loaded bar. With a width the drawing is that wide and
 * the shaft takes what the plates leave; without one the shaft is short.
 */
export function barDrawing(load: PlateLoad, unit: WeightUnit, height: number, width?: number) {
  const { shapes, length } = endShapes(load, unit, height);
  const scale = height / 32;
  const shortShaft = 34 * scale;
  const shaft = width ? Math.max(shortShaft, width - length * 2) : shortShaft;
  const drawn = length * 2 + shaft;
  // A bar too heavy for the width is drawn smaller, not cut.
  const shrink = width && drawn > width ? width / drawn : 1;
  return { shapes, length, shaft, drawn, shrink, scale };
}
