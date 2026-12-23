"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { buttonSecondary } from "./ui";

/** Retry for data the server fetched: asks it to render the route again. */
export function RefreshButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      className={`${buttonSecondary} mt-4`}
      disabled={pending}
      onClick={() => startTransition(() => router.refresh())}
    >
      Try again
    </button>
  );
}
