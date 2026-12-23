import { describe, expect, it } from "vitest";

import { nearestIndex, niceTicks, recordFlags, scaleTime, toPath } from "./chart";

describe("niceTicks", () => {
  it("covers the data with round steps", () => {
    expect(niceTicks(100, 112.5)).toEqual([100, 105, 110, 115]);
    expect(niceTicks(4000, 4200)).toEqual([4000, 4050, 4100, 4150, 4200]);
    expect(niceTicks(0, 12340)).toEqual([0, 5000, 10000, 15000]);
  });

  it("starts below a minimum that is not round itself", () => {
    expect(niceTicks(101, 119)).toEqual([100, 105, 110, 115, 120]);
  });

  it("gives a flat series room on both sides", () => {
    expect(niceTicks(80, 80)).toEqual([70, 75, 80, 85, 90]);
  });

  it("never goes below zero for data that starts there", () => {
    expect(niceTicks(0, 0)).toEqual([0, 0.5, 1]);
    expect(niceTicks(2, 40)[0]).toBe(0);
  });

  it("keeps decimal steps free of floating point noise", () => {
    expect(niceTicks(0.1, 0.7)).toEqual([0, 0.2, 0.4, 0.6, 0.8]);
  });

  it("does not step finer than the labels can show", () => {
    expect(niceTicks(60, 61)).toEqual([60, 60.25, 60.5, 60.75, 61]);
    expect(niceTicks(60, 61, 0.5)).toEqual([60, 60.5, 61]);
    expect(niceTicks(100, 100.2, 0.5)).toEqual([100, 100.5]);
  });
});

describe("scaleTime", () => {
  it("keeps the real distance between sessions", () => {
    expect(scaleTime([0, 10, 40], 10, 210)).toEqual([10, 60, 210]);
  });

  it("centres a single session, and sessions at the same moment", () => {
    expect(scaleTime([5], 0, 200)).toEqual([100]);
    expect(scaleTime([5, 5], 0, 200)).toEqual([100, 100]);
  });

  it("returns nothing for no data", () => {
    expect(scaleTime([], 0, 200)).toEqual([]);
  });
});

describe("recordFlags", () => {
  it("marks the sessions that beat everything before them", () => {
    expect(recordFlags([100, 105, 105, 102, 110])).toEqual([false, true, false, false, true]);
  });

  it("does not call the first session a record", () => {
    expect(recordFlags([100])).toEqual([false]);
    expect(recordFlags([])).toEqual([]);
  });
});

describe("nearestIndex", () => {
  it("picks the closest position, the earlier one on a tie", () => {
    expect(nearestIndex([10, 100, 200], 60)).toBe(1);
    expect(nearestIndex([10, 100, 200], 55)).toBe(0);
    expect(nearestIndex([10, 100, 200], 999)).toBe(2);
    expect(nearestIndex([10, 100, 200], -5)).toBe(0);
  });
});

describe("toPath", () => {
  it("builds an SVG path", () => {
    expect(
      toPath([
        { x: 1, y: 2 },
        { x: 3, y: 4 },
      ]),
    ).toBe("M1.0,2.0 L3.0,4.0");
  });
});
