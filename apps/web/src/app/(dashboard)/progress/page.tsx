import type { Metadata } from "next";
import { Suspense } from "react";

import { Progress, ProgressSkeleton } from "@/components/Progress";
import { pageTitle } from "@/components/ui";

export const metadata: Metadata = { title: "Progress" };

export default function ProgressPage() {
  return (
    <>
      <h1 className={pageTitle}>Progress</h1>
      <p className="mt-2 mb-7 text-muted">Every exercise you have logged, session by session.</p>
      <Suspense fallback={<ProgressSkeleton />}>
        <Progress />
      </Suspense>
    </>
  );
}
