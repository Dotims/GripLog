import { notFound } from "next/navigation";
import { ImageResponse } from "next/og";

import { factsLine, formatUtcDate, plural, workoutFacts } from "@/lib/format";
import { clip, OG_SIZE, ogLogo, ogOptions, OgFrame } from "@/lib/og";
import { loadPublicWorkout } from "@/lib/public-data";
import { theme } from "@/lib/theme";

export const alt = "Workout summary on GripLog";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const workout = await loadPublicWorkout(id);
  if (!workout) notFound();

  const exercises = workout.exercises.map((exercise) => exercise.name);
  const listed = exercises.slice(0, 3).join(", ");
  const rest = exercises.length - 3;

  return new ImageResponse(
    <OgFrame logo={await ogLogo()}>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ fontSize: 72, fontWeight: 700, letterSpacing: -2, lineHeight: 1.1 }}>
          {clip(workout.title, 44)}
        </div>
        <div style={{ marginTop: 14, fontSize: 30, color: theme.muted }}>
          {`${clip(workout.athlete.name, 30)} · ${formatUtcDate(workout.startedAt)}`}
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ fontSize: 46, fontWeight: 700 }}>{factsLine(workoutFacts(workout))}</div>
        {listed ? (
          <div style={{ marginTop: 14, fontSize: 28, color: theme.muted }}>
            {clip(rest > 0 ? `${listed} and ${rest} more` : listed, 70)}
          </div>
        ) : null}
        {workout.records.length > 0 ? (
          <div style={{ marginTop: 14, fontSize: 28, color: theme.gold }}>
            {`${plural(workout.records.length, "personal record")} in this workout`}
          </div>
        ) : null}
      </div>
    </OgFrame>,
    await ogOptions(),
  );
}
