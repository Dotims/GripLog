import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { RefreshButton } from "@/components/RefreshButton";
import { SettingsForm } from "@/components/SettingsForm";
import { Loading, Skeleton } from "@/components/states";
import { card, pageTitle } from "@/components/ui";
import { serverGraphql } from "@/lib/api";
import { requestCookie } from "@/lib/session";

import { savePublicProfile } from "./actions";

export const metadata: Metadata = { title: "Settings" };

async function PublicProfileSettings() {
  const cookie = await requestCookie();
  if (!cookie) redirect("/login");

  const result = await serverGraphql<{ me: { handle: string | null; isPublic: boolean } | null }>(
    cookie,
    `{ me { handle isPublic } }`,
  ).catch(() => null);
  if (result && !result.ok && result.status === 401) redirect("/login");
  if (!result?.ok || !result.data.me) {
    return (
      <div role="alert">
        <p className="font-semibold">Your settings did not load.</p>
        <p className="mt-1 text-muted">Check your connection and try again.</p>
        <RefreshButton />
      </div>
    );
  }

  return <SettingsForm initial={result.data.me} action={savePublicProfile} />;
}

export default function SettingsPage() {
  return (
    <>
      <h1 className={pageTitle}>Settings</h1>
      <section className={`${card} mt-7 max-w-2xl`}>
        <h2 className="text-xl font-bold tracking-tight">Public profile</h2>
        <p className="mt-1 mb-6 text-muted">
          Off by default. Turn it on to get a page you can share with people who do not use GripLog.
        </p>
        <Suspense
          fallback={
            <Loading label="Loading your settings">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="mt-4 h-12 w-full max-w-sm rounded-control" />
              <Skeleton className="mt-6 h-5 w-56" />
              <Skeleton className="mt-6 h-11 w-20 rounded-control" />
            </Loading>
          }
        >
          <PublicProfileSettings />
        </Suspense>
      </section>
    </>
  );
}
