import type { WeightUnit } from "@griplog/core";

/** A standard bar and the plates a gym has, heaviest first. */
export const BARBELL: Record<WeightUnit, { bar: number; plates: readonly number[] }> = {
  kg: { bar: 20, plates: [25, 20, 15, 10, 5, 2.5, 1.25] },
  lb: { bar: 45, plates: [45, 35, 25, 10, 5, 2.5] },
};

export type PlateLoad = {
  /** Weight of the empty bar. */
  bar: number;
  /** Plates on one end, from the collar outwards, heaviest first. */
  perSide: number[];
  /** What the bar weighs with those plates on both ends. */
  loaded: number;
  /** How much of the target the plates cannot make up. */
  short: number;
};

// Hundredths, so 1.25 and 2.5 add up without rounding errors.
const toHundredths = (value: number) => Math.round(value * 100);

/**
 * The plates to put on each end of the bar for a total weight, in the lifter's unit.
 * Null when the total is lighter than the bar itself.
 */
export function plateLoad(total: number, unit: WeightUnit): PlateLoad | null {
  const { bar, plates } = BARBELL[unit];
  if (!Number.isFinite(total) || total < bar) return null;

  let left = Math.floor((toHundredths(total) - toHundredths(bar)) / 2);
  const perSide: number[] = [];
  for (const plate of plates) {
    const size = toHundredths(plate);
    while (left >= size) {
      perSide.push(plate);
      left -= size;
    }
  }
  const onBar = perSide.reduce((sum, plate) => sum + toHundredths(plate), 0);
  const loaded = toHundredths(bar) + 2 * onBar;
  return {
    bar,
    perSide,
    loaded: loaded / 100,
    short: (toHundredths(total) - loaded) / 100,
  };
}

/** "2 × 25, 10, 2.5": the plates of one end, equal ones counted together. */
export function plateList(perSide: readonly number[]): string {
  const groups: { plate: number; count: number }[] = [];
  for (const plate of perSide) {
    const last = groups.at(-1);
    if (last && last.plate === plate) last.count += 1;
    else groups.push({ plate, count: 1 });
  }
  return groups.map((g) => (g.count > 1 ? `${g.count} × ${g.plate}` : String(g.plate))).join(", ");
}

/** One line beside the drawing: what goes on each end, and the total when the target cannot be made. */
export function describeLoad(
  load: PlateLoad,
  unit: WeightUnit,
  options: { bar?: boolean } = {},
): string {
  if (load.perSide.length === 0) return `Empty ${load.bar} ${unit} bar`;
  return [
    `${plateList(load.perSide)} per side`,
    options.bar ? `${load.bar} ${unit} bar` : null,
    load.short > 0 ? `${load.loaded} ${unit} in total` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}
