import { summaryLine, type WorkoutSummary } from "./summary";

const summary: WorkoutSummary = {
  durationSeconds: 67 * 60,
  volumeKg: 15010,
  sets: 19,
  records: 4,
  exercises: [],
};

describe("summaryLine", () => {
  it("joins time, volume and sets into one line", () => {
    expect(summaryLine(summary, "kg")).toBe("1h 07m · 15 010 kg · 19 sets");
  });

  it("follows the unit and the singular", () => {
    expect(summaryLine({ ...summary, sets: 1 }, "lb")).toBe("1h 07m · 33 091 lb · 1 set");
  });
});
