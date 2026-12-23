import type { Metadata } from "next";

import { Feed } from "@/components/Feed";
import { pageTitle } from "@/components/ui";

export const metadata: Metadata = { title: "Feed" };

export default function FeedPage() {
  return (
    <>
      <h1 className={pageTitle}>Feed</h1>
      <p className="mt-2 mb-7 text-muted">Workouts from you and the people you follow.</p>
      <div className="max-w-2xl">
        <Feed />
      </div>
    </>
  );
}
