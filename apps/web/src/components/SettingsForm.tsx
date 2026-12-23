"use client";

import { HANDLE_LIMITS } from "@griplog/core";
import Link from "next/link";
import { useActionState, useId, useState } from "react";

import { readSettingsForm, validateSettings, type SettingsState } from "@/lib/settings";

import { buttonPrimary, textLink } from "./ui";

type Props = {
  initial: { handle: string | null; isPublic: boolean };
  action: (state: SettingsState, formData: FormData) => Promise<SettingsState>;
};

export function SettingsForm({ initial, action }: Props) {
  const [state, formAction, pending] = useActionState(action, { status: "idle" });
  const [clientError, setClientError] = useState<string | null>(null);
  const handleId = useId();
  const hintId = useId();
  const errorId = useId();
  const publicId = useId();
  const publicHintId = useId();

  const saved = state.status === "saved" ? state : initial;
  // React resets the fields after every submit, so a failed one has to hand back what was typed.
  const values =
    state.status === "error"
      ? state.values
      : { handle: saved.handle ?? "", isPublic: saved.isPublic };
  const error = clientError ?? (state.status === "error" ? state.message : null);
  const handleInvalid =
    clientError !== null || (state.status === "error" && state.field === "handle");

  return (
    <form
      action={formAction}
      noValidate
      onSubmit={(event) => {
        const check = validateSettings(readSettingsForm(new FormData(event.currentTarget)));
        if (check.ok) {
          setClientError(null);
          return;
        }
        event.preventDefault();
        setClientError(check.message);
      }}
    >
      <label htmlFor={handleId} className="font-semibold">
        Handle
      </label>
      <p id={hintId} className="mt-1 text-sm text-muted">
        The address of your public page. {HANDLE_LIMITS.min} to {HANDLE_LIMITS.max} characters:
        letters, digits, hyphens and underscores.
      </p>
      <div className="mt-3 flex max-w-sm items-center rounded-control bg-surface-raised pl-4 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink">
        <span aria-hidden="true" className="text-muted">
          /u/
        </span>
        <input
          id={handleId}
          name="handle"
          defaultValue={values.handle}
          aria-describedby={error && handleInvalid ? `${hintId} ${errorId}` : hintId}
          aria-invalid={handleInvalid || undefined}
          autoCapitalize="none"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          className="h-12 min-w-0 flex-1 bg-transparent pr-4 outline-none"
        />
      </div>

      <div className="mt-6 flex items-start gap-3">
        <input
          id={publicId}
          name="isPublic"
          type="checkbox"
          defaultChecked={values.isPublic}
          aria-describedby={publicHintId}
          className="mt-0.5 size-5 shrink-0 accent-accent"
        />
        <div>
          <label htmlFor={publicId} className="font-semibold">
            Make my profile public
          </label>
          <p id={publicHintId} className="mt-1 text-sm text-muted">
            Anyone with the link sees your name, bio, training days, workouts and best lifts. Notes
            and your email stay private.
          </p>
        </div>
      </div>

      {error ? (
        <p id={errorId} role="alert" className="mt-5 text-error">
          {error}
        </p>
      ) : null}

      <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="submit" className={buttonPrimary} disabled={pending}>
          {pending ? "Saving" : "Save"}
        </button>
        <p role="status" className="text-muted">
          {state.status === "saved" && !error && !pending ? "Saved." : ""}
        </p>
      </div>

      {saved.isPublic && saved.handle ? (
        <p className="mt-6 border-t border-hairline pt-5">
          Your profile is public at{" "}
          <Link href={`/u/${saved.handle}`} prefetch={false} className={textLink}>
            /u/{saved.handle}
          </Link>
          .
        </p>
      ) : (
        <p className="mt-6 border-t border-hairline pt-5 text-muted">
          Your profile is private. Nobody can open your workouts without signing in.
        </p>
      )}
    </form>
  );
}
