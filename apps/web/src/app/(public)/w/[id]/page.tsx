import { RECORD_LABELS } from "@griplog/core";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Facts } from "@/components/Facts";
import { SetsTable } from "@/components/SetsTable";
import { card, pageTitle, textLink } from "@/components/ui";
import { factsLine, formatUtcDate, plural, workoutFacts } from "@/lib/format";
import { BUILD_PLACEHOLDER, loadPublicWorkout } from "@/lib/public-data";
import { formatRecordValue, recordsBySet } from "@/lib/records";

export const ensureStatic = "navigation";

export function generateStaticParams() {
  return [{ id: BUILD_PLACEHOLDER }];
}

export async function generateMetadata({ params }: PageProps<"/w/[id]">): Promise<Metadata> {
  const { id } = await params;
  const workout = await loadPublicWorkout(id);
  if (!workout) return { title: "Nothing public here", robots: { index: false } };

  const title = `${workout.title} by ${workout.athlete.name}`;
  const exercises = workout.exercises.map((exercise) => exercise.name).join(", ");
  const description = `${factsLine(workoutFacts(workout))}${exercises ? `. ${exercises}.` : "."}`;
  return {
    title,
    description,
    alternates: { canonical: `/w/${workout.id}` },
    openGraph: {
      type: "article",
      title,
      description,
      url: `/w/${workout.id}`,
      publishedTime: workout.startedAt,
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function PublicWorkoutPage({ params }: PageProps<"/w/[id]">) {
  const { id } = await params;
  const workout = await loadPublicWorkout(id);
  if (!workout) notFound();

  const markers = recordsBySet(workout.records);

  return (
    <article>
      <h1 className={pageTitle}>{workout.title}</h1>
      <p className="mt-2 text-muted">
        <Link href={`/u/${workout.athlete.handle}`} prefetch={false} className={textLink}>
          {workout.athlete.name}
        </Link>
        {" · "}
        <time dateTime={workout.startedAt}>{formatUtcDate(workout.startedAt)}</time>
      </p>
      <Facts
        className="mt-1"
        items={[...workoutFacts(workout), plural(workout.exercises.length, "exercise")]}
      />

      {workout.records.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-xl font-bold tracking-tight">Records set in this workout</h2>
          <ul className="mt-3 grid grid-cols-1 gap-1.5">
            {workout.records.map((record) => (
              <li key={`${record.exerciseId}:${record.kind}`}>
                <span className="font-semibold text-gold">{RECORD_LABELS[record.kind]}</span>
                {`: ${record.exerciseName}, ${formatRecordValue(record)}`}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="mt-8 grid grid-cols-1 gap-3.5">
        {workout.exercises.length === 0 ? (
          <p className="text-muted">No exercises were logged in this workout.</p>
        ) : null}
        {workout.exercises.map((exercise) => (
          <section key={exercise.id} className={card}>
            <h2 className="mb-2 text-lg font-semibold">{exercise.name}</h2>
            <SetsTable caption={`${exercise.name} sets`} sets={exercise.sets} records={markers} />
          </section>
        ))}
      </div>
    </article>
  );
}
