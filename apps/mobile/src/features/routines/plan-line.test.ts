import { planLine } from "./plan-line";

const empty = {
  type: "normal" as const,
  weightKg: null,
  reps: null,
  repsMax: null,
  durationSeconds: null,
  distanceMeters: null,
};

describe("planLine", () => {
  it("groups sets with the same target", () => {
    const set = { ...empty, reps: 8, repsMax: 12 };
    expect(planLine([set, set, set], "weight_reps", "kg")).toBe("3 sets of 8-12 reps");
  });

  it("names warm-ups and leaves out a missing target", () => {
    const warmup = { ...empty, type: "warmup" as const };
    const work = { ...empty, reps: 5, repsMax: 8 };
    expect(planLine([warmup, warmup, work, work, work, work], "weight_reps", "kg")).toBe(
      "2 warm-up sets, 4 sets of 5-8 reps",
    );
  });

  it("keeps the order when the target changes", () => {
    const heavy = { ...empty, weightKg: 100, reps: 5 };
    const back = { ...empty, weightKg: 80, reps: 10 };
    expect(planLine([heavy, back, back], "weight_reps", "kg")).toBe(
      "1 set of 100 kg × 5, 2 sets of 80 kg × 10",
    );
  });

  it("marks drop sets, sets to failure and timed sets", () => {
    const drop = { ...empty, type: "dropset" as const, reps: 12 };
    const failure = { ...empty, type: "failure" as const, reps: 10 };
    expect(planLine([drop, failure], "reps", "kg")).toBe(
      "1 drop set of 12 reps, 1 set of 10 reps to failure",
    );
    expect(planLine([{ ...empty, durationSeconds: 45 }], "duration", "kg")).toBe("1 set of 0:45");
  });

  it("is empty for an exercise without sets", () => {
    expect(planLine([], "weight_reps", "kg")).toBe("");
  });
});
