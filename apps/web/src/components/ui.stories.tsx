import preview from "../../.storybook/preview";

import {
  buttonGhost,
  buttonPrimary,
  buttonSecondary,
  card,
  input,
  pageTitle,
  textLink,
} from "./ui";

const meta = preview.meta({ title: "Foundations/Controls" });

export const Buttons = meta.story(() => (
  <div className="flex flex-wrap items-center gap-3">
    <button type="button" className={buttonPrimary}>
      Open the demo
    </button>
    <button type="button" className={buttonSecondary}>
      Try again
    </button>
    <button type="button" className={buttonGhost}>
      Cancel
    </button>
    <button type="button" className={buttonPrimary} disabled>
      Saving
    </button>
  </div>
));

export const Field = meta.story(() => (
  <label className="grid max-w-sm gap-2">
    <span className="font-semibold">Handle</span>
    <input className={input} defaultValue="alex" />
    <span className="text-sm text-muted">Your public page will be at /u/alex.</span>
  </label>
));

export const CardAndText = meta.story(() => (
  <div className="grid gap-6">
    <h1 className={pageTitle}>Your training</h1>
    <div className={card}>
      <p className="font-semibold">Nothing here yet</p>
      <p className="mt-1 text-muted">
        Log a workout in the phone app, or read{" "}
        <a href="#how" className={textLink}>
          how sync works
        </a>
        .
      </p>
    </div>
  </div>
));
