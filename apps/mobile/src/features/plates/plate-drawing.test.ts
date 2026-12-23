import { barDrawing } from "./plate-drawing";
import { plateLoad } from "./plates";

describe("barDrawing", () => {
  it("draws the collar and then every plate, the heaviest first", () => {
    const { shapes } = barDrawing(plateLoad(140, "kg")!, "kg", 32);
    // Collar, 25, 25, 10.
    expect(shapes).toHaveLength(4);
    const [, first, second, third] = shapes;
    expect(first!.height).toBe(32);
    expect(second!.x).toBeGreaterThan(first!.x + first!.width);
    expect(third!.height).toBeLessThan(second!.height);
  });

  it("gives a plate its own height, so a lighter one is never taller", () => {
    const { shapes } = barDrawing(plateLoad(107.5, "kg")!, "kg", 32);
    const heights = shapes.slice(1).map((shape) => shape.height);
    expect(heights).toEqual([...heights].sort((a, b) => b - a));
  });

  it("is exactly as wide as asked when the plates leave room for the shaft", () => {
    const { drawn, shrink, shaft } = barDrawing(plateLoad(60, "kg")!, "kg", 52, 342);
    expect(drawn).toBeCloseTo(342);
    expect(shrink).toBe(1);
    expect(shaft).toBeGreaterThan(200);
  });

  it("shrinks a bar too heavy for the width instead of cutting it", () => {
    const { drawn, shrink } = barDrawing(plateLoad(400, "kg")!, "kg", 52, 180);
    expect(drawn).toBeGreaterThan(180);
    expect(drawn * shrink).toBeCloseTo(180);
  });

  it("stops drawing at ten plates an end", () => {
    const { shapes } = barDrawing(plateLoad(620, "kg")!, "kg", 32);
    expect(shapes).toHaveLength(11);
  });

  it("draws an empty bar with its collars and nothing else", () => {
    expect(barDrawing(plateLoad(20, "kg")!, "kg", 32).shapes).toHaveLength(1);
  });

  it("gives pound plates the look of the nearest kilogram plate", () => {
    const pounds = barDrawing(plateLoad(135, "lb")!, "lb", 32).shapes[1]!;
    const kilos = barDrawing(plateLoad(60, "kg")!, "kg", 32).shapes[1]!;
    expect(pounds.fill).toBe(kilos.fill);
  });
});
