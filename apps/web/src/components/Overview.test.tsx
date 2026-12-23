import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { graphql } from "@/lib/graphql";
import type { Overview as OverviewData } from "@/lib/queries";

import { Overview, weekFigures } from "./Overview";

vi.mock("@/lib/graphql", () => ({ graphql: vi.fn() }));

const answer = vi.mocked(graphql);

const data: OverviewData = {
  me: { readOnly: false, workoutCount: 42 },
  overview: {
    thisWeek: { sessions: 3, volumeKg: 12340, durationSeconds: 11520 },
    lastWeek: { sessions: 4, volumeKg: 14020.4, durationSeconds: 13800 },
    streakWeeks: 12,
    heatmap: {
      from: "2026-06-29",
      to: "2026-12-23",
      days: [
        { date: "2026-12-21", workouts: 1 },
        { date: "2026-12-22", workouts: 2 },
      ],
    },
    bestLifts: [
      {
        exerciseId: "Barbell_Squat",
        name: "Barbell Squat",
        weightKg: 120,
        reps: 5,
        oneRepMaxKg: 140,
        achievedAt: "2026-12-01T10:00:00.000Z",
        workoutId: "w1",
      },
    ],
  },
};

function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <Overview />
    </QueryClientProvider>,
  );
}

beforeEach(() => vi.clearAllMocks());

describe("Overview", () => {
  it("sets this week next to the last one, with the streak, the days and the best lifts", async () => {
    answer.mockResolvedValue(data);
    show();

    const week = await screen.findByRole("region", { name: "This week" });
    const pairs = within(week)
      .getAllByRole("definition")
      .map((item) => item.textContent);
    expect(pairs).toEqual([
      "34 last week",
      "12 340 kg14 020 kg last week",
      "3h 12m3h 50m last week",
      "12 weeksin a row with a workout",
    ]);

    const lifts = screen.getByRole("table", { name: /^Best set for each exercise/ });
    expect(within(lifts).getByRole("link", { name: "120 kg × 5" })).toHaveAttribute(
      "href",
      "/workouts/w1",
    );
    expect(within(lifts).getByText("140 kg")).toBeVisible();
    expect(
      within(screen.getByRole("region", { name: "Training days" })).getByText(
        /^2 training days in the last 26 weeks/,
      ),
    ).toBeVisible();
    expect(screen.queryByText(/shared demo account/)).toBeNull();
  });

  it("tells a demo visitor that the account is shared and read-only", async () => {
    answer.mockResolvedValue({ ...data, me: { readOnly: true, workoutCount: 42 } });
    show();

    expect(
      await screen.findByText(/^This is the shared demo account\. It is read-only/),
    ).toBeVisible();
  });

  it("says what to do when nothing is logged yet", async () => {
    answer.mockResolvedValue({
      me: { readOnly: false, workoutCount: 0 },
      overview: {
        ...data.overview,
        streakWeeks: 0,
        bestLifts: [],
        heatmap: { ...data.overview.heatmap, days: [] },
      },
    });
    show();

    expect(await screen.findByText("Nothing logged yet.")).toBeVisible();
    expect(screen.queryByRole("region", { name: "This week" })).toBeNull();
  });

  it("offers another try when the overview does not load", async () => {
    answer.mockRejectedValueOnce(new Error("offline")).mockResolvedValue(data);
    show();

    expect(await screen.findByRole("alert")).toHaveTextContent("Your overview did not load.");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("region", { name: "This week" })).toBeVisible();
  });
});

describe("weekFigures", () => {
  it("counts the streak in weeks, and invites a start when there is none", () => {
    const streak = (streakWeeks: number) =>
      weekFigures({ ...data.overview, streakWeeks }).find((figure) => figure.label === "Streak");

    expect(streak(1)).toMatchObject({ value: "1 week", note: "in a row with a workout" });
    expect(streak(12)).toMatchObject({ value: "12 weeks", note: "in a row with a workout" });
    expect(streak(0)).toMatchObject({ value: "0 weeks", note: "a workout this week starts one" });
  });
});
