import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";

import { BestLiftsTable } from "@/components/BestLifts";
import { Facts } from "@/components/Facts";
import { Heatmap } from "@/components/Heatmap";
import { card, pageTitle, textLink } from "@/components/ui";
import { formatUtcDate, formatUtcMonth, formatVolume, plural, workoutFacts } from "@/lib/format";
import { BUILD_PLACEHOLDER, canonicalHandle, loadPublicProfile } from "@/lib/public-data";
import { SITE_NAME } from "@/lib/site";

// Every request gets finished HTML: a new handle waits for its page instead of streaming a shell.
export const ensureStatic = "navigation";

export function generateStaticParams() {
  return [{ handle: BUILD_PLACEHOLDER }];
}

const sectionTitle = "text-xl font-bold tracking-tight";

export async function generateMetadata({ params }: PageProps<"/u/[handle]">): Promise<Metadata> {
  const { handle } = await params;
  const profile = await loadPublicProfile(handle);
  if (!profile) return { title: "Nothing public here", robots: { index: false } };

  const title = `${profile.name} (@${profile.handle})`;
  const description =
    profile.totals.workouts === 0
      ? `${profile.name} trains with ${SITE_NAME}.`
      : `${plural(profile.totals.workouts, "workout")} and ${formatVolume(profile.totals.volumeKg)} lifted, logged with ${SITE_NAME}.`;
  return {
    title,
    description,
    alternates: { canonical: `/u/${profile.handle}` },
    openGraph: { type: "profile", title, description, url: `/u/${profile.handle}` },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function ProfilePage({ params }: PageProps<"/u/[handle]">) {
  const { handle } = await params;
  const canonical = canonicalHandle(handle);
  if (canonical !== null && canonical !== handle) permanentRedirect(`/u/${canonical}`);

  const profile = await loadPublicProfile(handle);
  if (!profile) notFound();

  const { totals } = profile;

  return (
    <article>
      <h1 className={pageTitle}>{profile.name}</h1>
      <p className="mt-1 text-muted">@{profile.handle}</p>
      {profile.bio ? <p className="mt-4 max-w-prose">{profile.bio}</p> : null}
      {totals.workouts === 0 ? (
        <p className="mt-4 text-muted">No workouts logged yet.</p>
      ) : (
        <Facts
          className="mt-4"
          items={[
            plural(totals.workouts, "workout"),
            plural(totals.sets, "set"),
            `${formatVolume(totals.volumeKg)} lifted`,
            totals.firstWorkoutAt && `training since ${formatUtcMonth(totals.firstWorkoutAt)}`,
          ]}
        />
      )}

      <section className="mt-10">
        <h2 className={sectionTitle}>Training days</h2>
        <div className="mt-4">
          <Heatmap heatmap={profile.heatmap} />
        </div>
      </section>

      <section className={`${card} mt-10`}>
        <h2 className={sectionTitle}>Recent workouts</h2>
        {profile.recentWorkouts.length === 0 ? (
          <p className="mt-3 text-muted">No workouts yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-hairline">
            {profile.recentWorkouts.map((workout) => (
              <li key={workout.id} className="py-3.5 last:pb-0">
                <Link
                  href={`/w/${workout.id}`}
                  prefetch={false}
                  className={`${textLink} font-semibold`}
                >
                  {workout.title}
                </Link>
                <Facts
                  className="mt-1 text-sm"
                  items={[
                    <time key="date" dateTime={workout.startedAt}>
                      {formatUtcDate(workout.startedAt)}
                    </time>,
                    ...workoutFacts(workout),
                  ]}
                />
                {workout.exerciseNames.length > 0 ? (
                  <p className="mt-1 text-sm text-muted">{workout.exerciseNames.join(", ")}</p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={`${card} mt-3.5`}>
        <h2 className={sectionTitle}>Best lifts</h2>
        {profile.bestLifts.length === 0 ? (
          <p className="mt-3 text-muted">No weighted lifts yet.</p>
        ) : (
          <BestLiftsTable
            lifts={profile.bestLifts}
            workoutHref={(id) => `/w/${id}`}
            dates
            prefetch={false}
          />
        )}
      </section>
    </article>
  );
}
