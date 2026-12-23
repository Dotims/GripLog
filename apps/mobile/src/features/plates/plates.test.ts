import { describeLoad, plateList, plateLoad } from "./plates";

describe("plateLoad", () => {
  it("loads the heaviest plates first on a 20 kg bar", () => {
    expect(plateLoad(100, "kg")).toEqual({ bar: 20, perSide: [25, 15], loaded: 100, short: 0 });
    expect(plateLoad(77.5, "kg")?.perSide).toEqual([25, 2.5, 1.25]);
    expect(plateLoad(140, "kg")?.perSide).toEqual([25, 25, 10]);
  });

  it.each([
    [70, [25]],
    [60, [20]],
    [50, [15]],
    [40, [10]],
    [30, [5]],
    [25, [2.5]],
    [22.5, [1.25]],
  ])("knows every plate size: %d kg", (total, perSide) => {
    expect(plateLoad(total, "kg")?.perSide).toEqual(perSide);
  });

  it("repeats a plate as often as it fits", () => {
    expect(plateLoad(177.5, "kg")?.perSide).toEqual([25, 25, 25, 2.5, 1.25]);
  });

  it("gives an empty bar for exactly the bar weight and nothing below it", () => {
    expect(plateLoad(20, "kg")).toEqual({ bar: 20, perSide: [], loaded: 20, short: 0 });
    expect(plateLoad(19.5, "kg")).toBeNull();
    expect(plateLoad(0, "kg")).toBeNull();
    expect(plateLoad(Number.NaN, "kg")).toBeNull();
  });

  it("says how much it cannot load when the plates do not add up", () => {
    expect(plateLoad(81, "kg")).toEqual({ bar: 20, perSide: [25, 5], loaded: 80, short: 1 });
    expect(plateLoad(21, "kg")).toEqual({ bar: 20, perSide: [], loaded: 20, short: 1 });
  });

  it("works in pounds with a 45 lb bar", () => {
    expect(plateLoad(135, "lb")).toEqual({ bar: 45, perSide: [45], loaded: 135, short: 0 });
    expect(plateLoad(225, "lb")?.perSide).toEqual([45, 45]);
    expect(plateLoad(185, "lb")?.perSide).toEqual([45, 25]);
    expect(plateLoad(100, "lb")?.perSide).toEqual([25, 2.5]);
    expect(plateLoad(44, "lb")).toBeNull();
  });

  it("stays exact with fractions that floats get wrong", () => {
    expect(plateLoad(62.5, "kg")).toEqual({ bar: 20, perSide: [20, 1.25], loaded: 62.5, short: 0 });
    expect(plateLoad(47.5, "kg")?.short).toBe(0);
  });
});

describe("describing a load", () => {
  it("counts equal plates together", () => {
    expect(plateList([25, 25, 10, 2.5])).toBe("2 × 25, 10, 2.5");
    expect(plateList([])).toBe("");
  });

  it("writes one line for the lifter", () => {
    expect(describeLoad(plateLoad(140, "kg")!, "kg")).toBe("2 × 25, 10 per side");
    expect(describeLoad(plateLoad(20, "kg")!, "kg")).toBe("Empty 20 kg bar");
    expect(describeLoad(plateLoad(81, "kg")!, "kg")).toBe("25, 5 per side · 80 kg in total");
    expect(describeLoad(plateLoad(21, "kg")!, "kg")).toBe("Empty 20 kg bar");
    expect(describeLoad(plateLoad(135, "lb")!, "lb")).toBe("45 per side");
    expect(describeLoad(plateLoad(140, "kg")!, "kg", { bar: true })).toBe(
      "2 × 25, 10 per side · 20 kg bar",
    );
  });
});
