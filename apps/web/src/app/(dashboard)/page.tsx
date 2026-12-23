import type { Metadata } from "next";

import { Feed } from "@/components/Feed";
import { Overview } from "@/components/Overview";
import { pageTitle } from "@/components/ui";

export const metadata: Metadata = { title: "Home" };

export default function HomePage() {
  return (
    <>
      <h1 className={pageTitle}>Your training</h1>
      <div className="mt-7">
        <Overview />
      </div>
      <h2 className="mt-12 text-2xl font-bold tracking-tight">Feed</h2>
      <p className="mt-1 mb-5 text-muted">Workouts from you and the people you follow.</p>
      <div className="max-w-2xl">
        <Feed />
      </div>
    </>
  );
}
