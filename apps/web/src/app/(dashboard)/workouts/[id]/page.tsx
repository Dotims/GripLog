import type { Metadata } from "next";
import { Suspense } from "react";

import { WorkoutSkeleton, WorkoutView } from "@/components/WorkoutView";

export const metadata: Metadata = { title: "Workout" };

export default function WorkoutPage({ params }: PageProps<"/workouts/[id]">) {
  return (
    <div className="max-w-2xl">
      <Suspense fallback={<WorkoutSkeleton />}>
        <WorkoutView params={params} />
      </Suspense>
    </div>
  );
}
