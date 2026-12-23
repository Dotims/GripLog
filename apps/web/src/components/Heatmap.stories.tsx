import preview from "../../.storybook/preview";

import { Heatmap } from "./Heatmap";

const DAY_MS = 24 * 60 * 60 * 1000;
const FROM = Date.UTC(2026, 5, 29);
const WEEKS = 26;

/** Monday, Tuesday, Thursday and Saturday, with a week off and a second session now and then. */
const days = Array.from({ length: WEEKS }, (_, week) => week)
  .filter((week) => week !== 9)
  .flatMap((week) =>
    [0, 1, 3, 5]
      .filter((weekday) => (week * 7 + weekday) % 11 !== 0)
      .map((weekday) => ({
        date: new Date(FROM + (week * 7 + weekday) * DAY_MS).toISOString().slice(0, 10),
        workouts: (week + weekday) % 9 === 0 ? 2 : 1,
      })),
  );

const range = { from: "2026-06-29", to: "2026-12-27" };

const meta = preview.meta({ title: "Profile/Heatmap", component: Heatmap });

export const HalfAYear = meta.story({ args: { heatmap: { ...range, days } } });

export const JustStarted = meta.story({
  args: { heatmap: { ...range, days: [{ date: "2026-12-21", workouts: 1 }] } },
});

export const NothingLogged = meta.story({ args: { heatmap: { ...range, days: [] } } });
