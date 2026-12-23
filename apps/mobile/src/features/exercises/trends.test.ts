import { exerciseTrends, TREND_SESSIONS, trendWord, type TrendRow } from "./trends";

const set = (
  exerciseId: string,
  workoutId: string,
  weightKg: number,
  reps: number,
  extra: Partial<TrendRow> = {},
): TrendRow => ({
  exerciseId,
  trackingType: "weight_reps",
  workoutId,
  type: "normal",
  weightKg,
  reps,
  durationSeconds: null,
  ...extra,
});

describe("exerciseTrends", () => {
  it("charts the best estimated 1RM of each session, oldest first", () => {
    const trends = exerciseTrends([
      set("bench", "w1", 80, 5),
      set("bench", "w1", 70, 8),
      set("bench", "w2", 82.5, 5),
      set("bench", "w3", 85, 5),
    ]);
    expect(trends.get("bench")).toEqual([90, 92.8, 95.6]);
  });

  it("leaves warm-ups out", () => {
    const trends = exerciseTrends([
      set("bench", "w1", 200, 1, { type: "warmup" }),
      set("bench", "w1", 80, 5),
      set("bench", "w2", 80, 5),
    ]);
    expect(trends.get("bench")).toEqual([90, 90]);
  });

  it("has nothing to draw for an exercise done once", () => {
    expect(exerciseTrends([set("squat", "w1", 100, 5)]).has("squat")).toBe(false);
  });

  it("keeps exercises apart and charts time for timed ones", () => {
    const plank = { trackingType: "duration" as const, weightKg: null, reps: null };
    const trends = exerciseTrends([
      set("bench", "w1", 80, 5),
      set("plank", "w1", 0, 0, { ...plank, durationSeconds: 60 }),
      set("bench", "w2", 85, 5),
      set("plank", "w2", 0, 0, { ...plank, durationSeconds: 75 }),
    ]);
    expect(trends.get("bench")).toEqual([90, 95.6]);
    expect(trends.get("plank")).toEqual([60, 75]);
  });

  it("keeps only the most recent sessions", () => {
    const rows = Array.from({ length: TREND_SESSIONS + 3 }, (_, i) =>
      set("row", `w${i}`, 50 + i, 1),
    );
    const trend = exerciseTrends(rows).get("row")!;
    expect(trend).toHaveLength(TREND_SESSIONS);
    expect(trend.at(0)).toBe(53);
    expect(trend.at(-1)).toBe(50 + TREND_SESSIONS + 2);
  });
});

describe("trendWord", () => {
  it("compares the newest session with the oldest one charted", () => {
    expect(trendWord([80, 70, 85])).toBe("trending up");
    expect(trendWord([80, 90, 75])).toBe("trending down");
    expect(trendWord([80, 90, 80])).toBe("holding steady");
  });
});
