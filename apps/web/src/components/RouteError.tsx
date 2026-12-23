"use client";

import { useEffect } from "react";

import { buttonSecondary, card } from "./ui";

export function RouteError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className={card}>
      <h1 className="text-xl font-bold tracking-tight">This page did not load.</h1>
      <p className="mt-1 text-muted">Something failed on our side. Try again in a moment.</p>
      <button type="button" className={`${buttonSecondary} mt-4`} onClick={() => retry()}>
        Try again
      </button>
    </div>
  );
}
