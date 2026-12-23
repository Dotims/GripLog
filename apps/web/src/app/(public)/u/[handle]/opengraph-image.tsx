import { notFound } from "next/navigation";
import { ImageResponse } from "next/og";

import { formatVolume, plural } from "@/lib/format";
import { buildHeatmap } from "@/lib/heatmap";
import { clip, OG_SIZE, ogLogo, ogOptions, OgFrame } from "@/lib/og";
import { loadPublicProfile } from "@/lib/public-data";
import { theme } from "@/lib/theme";

export const alt = "Training summary on GripLog";
export const size = OG_SIZE;
export const contentType = "image/png";

const CELL = 18;
const GAP = 5;
const LEVELS = [theme.heatRest, theme.accent, theme.heatMore];

export default async function Image({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const profile = await loadPublicProfile(handle);
  if (!profile) notFound();

  const grid = buildHeatmap(profile.heatmap);
  const weeks = Array.from({ length: grid.weeks }, (_, week) =>
    grid.cells.slice(week * 7, week * 7 + 7),
  );
  const facts =
    profile.totals.workouts === 0
      ? "No workouts logged yet"
      : `${plural(profile.totals.workouts, "workout")} · ${formatVolume(profile.totals.volumeKg)} lifted`;

  return new ImageResponse(
    <OgFrame logo={await ogLogo()}>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ fontSize: 76, fontWeight: 700, letterSpacing: -2, lineHeight: 1.1 }}>
          {clip(profile.name, 26)}
        </div>
        <div style={{ marginTop: 8, fontSize: 32, color: theme.muted }}>{`@${profile.handle}`}</div>
        <div style={{ marginTop: 28, fontSize: 40 }}>{facts}</div>
      </div>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 32 }}>
        <div style={{ display: "flex", gap: GAP }}>
          {weeks.map((week, index) => (
            <div key={index} style={{ display: "flex", flexDirection: "column", gap: GAP }}>
              {week.map((cell) => (
                <div
                  key={cell.date}
                  style={{
                    width: CELL,
                    height: CELL,
                    borderRadius: 4,
                    background: LEVELS[Math.min(cell.workouts, 2)],
                  }}
                />
              ))}
            </div>
          ))}
        </div>
        <div style={{ display: "flex", fontSize: 26, color: theme.muted }}>
          {`${plural(grid.trainingDays, "training day")} in ${plural(grid.weeks, "week")}`}
        </div>
      </div>
    </OgFrame>,
    await ogOptions(),
  );
}
