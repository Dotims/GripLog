"use client";

import { RouteError } from "@/components/RouteError";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-5 py-10">
      <RouteError error={error} retry={retry} />
    </main>
  );
}
