import preview from "../../.storybook/preview";

import { LineChart } from "./LineChart";

const kg = (value: number) => `${value} kg`;
const VALUES = [92.5, 95, 95, 97.5, 96, 100, 100, 102.5, 99, 105, 107.5, 106, 110, 112.5];

/** One session a week from the first Monday of September 2026. */
const sessions = VALUES.map((value, week) => ({
  date: new Date(Date.UTC(2026, 8, 7 + week * 7, 17)).toISOString(),
  value,
}));

const meta = preview.meta({
  title: "Progress/LineChart",
  component: LineChart,
  args: { title: "Estimated 1RM", format: kg },
});

/** Sessions that beat everything before them carry a gold mark. Arrow keys move the reading. */
export const FourMonths = meta.story({ args: { sessions } });

export const TwoSessions = meta.story({ args: { sessions: sessions.slice(0, 2) } });

export const OneSession = meta.story({ args: { sessions: sessions.slice(0, 1) } });

export const NothingLogged = meta.story({ args: { sessions: [] } });
