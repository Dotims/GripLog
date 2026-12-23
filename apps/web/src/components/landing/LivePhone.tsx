"use client";

import { useState, useSyncExternalStore } from "react";

import { buttonPrimary } from "../ui";

const never = () => () => {};

/** A sheet over the foot of the screen, so nothing on the still image competes with what it says. */
const sheet = "absolute inset-x-0 bottom-0 rounded-t-card bg-surface-raised px-4 pt-4 pb-6";

/** Swaps the still image for the running app, where the browser isolates the page. */
export function LivePhone({ path }: { path: string }) {
  const [running, setRunning] = useState(false);
  // False in Safari and in every iPhone browser: without isolation the app's SQLite cannot start.
  const isolated = useSyncExternalStore(
    never,
    () => window.crossOriginIsolated === true,
    () => true,
  );

  if (!isolated) {
    return (
      <p className={`${sheet} text-sm`}>
        The live preview needs Chrome, Edge or Firefox on a computer or Android.
      </p>
    );
  }
  if (!running) {
    return (
      <div className={sheet}>
        <button
          type="button"
          className={`${buttonPrimary} w-full`}
          onClick={() => setRunning(true)}
        >
          Run the app here
        </button>
      </div>
    );
  }
  return (
    <iframe
      // The button that had focus is gone, so the keyboard continues inside the app.
      ref={(frame) => frame?.focus()}
      src={path}
      title="GripLog phone app, running live"
      allow="cross-origin-isolated"
      className="absolute top-0 left-0 h-[800px] w-[360px] origin-top-left scale-[0.8] border-0"
    />
  );
}
