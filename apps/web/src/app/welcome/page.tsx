import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { Brand } from "@/components/Brand";
import { Facts } from "@/components/Facts";
import { Heatmap } from "@/components/Heatmap";
import { LandingActions } from "@/components/landing/Actions";
import { LivePhone } from "@/components/landing/LivePhone";
import { Loading, Skeleton } from "@/components/states";
import { buttonGhost, buttonSecondary, textLink } from "@/components/ui";
import { phoneAppPath } from "@/lib/env";
import { formatUtcMonth, formatVolume, plural } from "@/lib/format";
import { loadPublicProfile } from "@/lib/public-data";
import { DEMO_HANDLE, REPO_URL } from "@/lib/site";

import poster from "../../../public/phone-poster.webp";

const TITLE = "GripLog: a workout log that works without a signal";
const DESCRIPTION =
  "A phone app that logs sets offline, a sync API and a web dashboard with progress charts. Open source, and both run in the browser.";

export async function generateMetadata(): Promise<Metadata> {
  // Resolved per request: the preview image link carries the address the server runs under.
  await connection();
  return {
    title: { absolute: TITLE },
    description: DESCRIPTION,
    alternates: { canonical: "/" },
    openGraph: { type: "website", title: TITLE, description: DESCRIPTION, url: "/" },
    twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
  };
}

const BUILT = [
  {
    part: "Phone app",
    text: "React Native with Expo. Every set is written to SQLite on the phone first, so logging works with no signal. Changes wait in an outbox until there is a connection.",
    path: "apps/mobile/src/features/sync",
  },
  {
    part: "Sync API",
    text: "Hono and Postgres. A push is one transaction and safe to repeat, because every change carries its own id. When two devices edit the same row, the newer edit wins.",
    path: "apps/api/src/sync",
  },
  {
    part: "Web dashboard",
    text: "Next.js. Public profiles and workouts are rendered on the server, and the dashboard reads the same data through GraphQL.",
    path: "apps/api/src/graphql",
  },
  {
    part: "Infrastructure",
    text: "AWS, described in code with CDK. The API and this site run as containers on Lambda behind CloudFront, with Postgres on RDS and the phone app's browser build on S3.",
    path: "infra",
  },
];

const sectionTitle = "text-2xl font-bold tracking-tight";

/** The frame the still image sits in; the running app takes its place on request. */
async function Live() {
  await connection();
  const path = phoneAppPath();
  return path ? <LivePhone path={path} /> : null;
}

/** Read from the API on each request, so these are the numbers the demo itself shows. */
async function DemoAccount() {
  await connection();
  const profile = await loadPublicProfile(DEMO_HANDLE).catch(() => null);
  if (!profile || profile.totals.workouts === 0) {
    return <p className="text-muted">This server has no demo data yet.</p>;
  }
  const { totals } = profile;
  return (
    <>
      <Facts
        items={[
          plural(totals.workouts, "workout"),
          plural(totals.sets, "set"),
          `${formatVolume(totals.volumeKg)} lifted`,
          totals.firstWorkoutAt && `training since ${formatUtcMonth(totals.firstWorkoutAt)}`,
        ]}
      />
      <div className="mt-6">
        <Heatmap heatmap={profile.heatmap} />
      </div>
      <p className="mt-5">
        <Link href={`/u/${profile.handle}`} prefetch={false} className={textLink}>
          Open the public profile of this account
        </Link>
      </p>
    </>
  );
}

export default function LandingPage() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-5">
      <header className="flex items-center justify-between gap-4 py-5">
        <Brand />
        <nav aria-label="Site" className="flex items-center gap-2">
          <a href={REPO_URL} className={buttonGhost}>
            Source
          </a>
          <Link href="/login" prefetch={false} className={buttonSecondary}>
            Sign in
          </Link>
        </nav>
      </header>

      <main id="main" className="flex-1 pb-20">
        <section className="grid grid-cols-1 items-center gap-12 pt-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-20 lg:pt-14">
          <div>
            <h1 className="text-4xl font-bold tracking-tight text-balance sm:text-5xl">
              A workout log that keeps working when the gym has no signal.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted">
              GripLog is a phone app that saves every set on the device first and syncs when it can.
              This dashboard shows the same workouts as a feed, progress charts and public training
              pages.
            </p>
            <div className="mt-8">
              <LandingActions />
            </div>
            <p className="mt-8 flex flex-wrap gap-x-6 gap-y-2">
              <a href={REPO_URL} className={textLink}>
                Source on GitHub
              </a>
              <Link href={`/u/${DEMO_HANDLE}`} prefetch={false} className={textLink}>
                A public training page
              </Link>
            </p>
          </div>

          <figure className="mx-auto w-fit lg:mx-0">
            <div className="rounded-[2.5rem] bg-surface-alt p-1.5">
              <div className="relative h-[640px] w-[288px] overflow-hidden rounded-[2.125rem] bg-background">
                <Image
                  src={poster}
                  alt="The phone app in the middle of a workout: three bench press sets ticked off, the next ones filled in from last time."
                  width={360}
                  height={800}
                  preload
                  loading="eager"
                  fetchPriority="high"
                  className="size-full object-cover"
                />
                <Suspense fallback={null}>
                  <Live />
                </Suspense>
              </div>
            </div>
            <figcaption className="mt-3 text-center text-sm text-muted">
              The phone app during a workout.
            </figcaption>
          </figure>
        </section>

        <section className="mt-20 grid grid-cols-1 gap-x-16 gap-y-4 border-t border-hairline pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,36rem)]">
          <div>
            <h2 className={sectionTitle}>The demo account right now</h2>
            <p className="mt-3 max-w-md text-muted">
              One account that every visitor shares. The numbers are read from the API each time
              this page is rendered.
            </p>
          </div>
          {/* Tall enough for the answer, so the section below does not move when it arrives. */}
          <div className="min-h-[23rem]">
            <Suspense
              fallback={
                <Loading label="Loading the demo account">
                  <Skeleton className="h-5 w-full max-w-md" />
                  <Skeleton className="mt-6 h-40 w-full" />
                </Loading>
              }
            >
              <DemoAccount />
            </Suspense>
          </div>
        </section>

        <section className="mt-16 border-t border-hairline pt-10">
          <h2 className={sectionTitle}>How it is built</h2>
          <dl className="mt-4">
            {BUILT.map((item) => (
              <div
                key={item.part}
                className="grid grid-cols-1 gap-x-10 gap-y-1 border-b border-hairline py-5 last:border-b-0 md:grid-cols-[11rem_minmax(0,1fr)]"
              >
                <dt className="font-semibold">{item.part}</dt>
                <dd>
                  <p className="max-w-prose text-muted">{item.text}</p>
                  <p className="mt-2 text-sm">
                    <a href={`${REPO_URL}/tree/main/${item.path}`} className={textLink}>
                      {item.path}
                    </a>
                  </p>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <footer className="border-t border-hairline py-6 text-sm text-muted">
        GripLog is open source under the MIT license.
      </footer>
    </div>
  );
}
