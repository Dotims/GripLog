"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { DEMO_FAILED, NO_ANSWER, startDemo } from "@/lib/demo";
import { PHONE_APP_URL } from "@/lib/site";

import { buttonPrimary, buttonSecondary, textLink } from "../ui";

type State = "idle" | "pending" | "missing" | "failed" | "offline";

export function LandingActions() {
  const [state, setState] = useState<State>("idle");
  const signUp = useRef<HTMLAnchorElement>(null);

  // The demo button is removed while it holds focus, so focus moves to the way in that is left.
  useEffect(() => {
    if (state === "missing") signUp.current?.focus();
  }, [state]);

  const openDemo = async () => {
    setState("pending");
    try {
      const outcome = await startDemo();
      // A full load, so the server renders the dashboard with the new cookie.
      if (outcome === "started") window.location.assign("/");
      else setState(outcome);
    } catch {
      setState("offline");
    }
  };

  return (
    <div>
      <div className="grid grid-cols-1 gap-3 sm:flex sm:flex-wrap">
        {state === "missing" ? null : (
          <button
            type="button"
            className={buttonPrimary}
            disabled={state === "pending"}
            onClick={() => void openDemo()}
          >
            Open the dashboard demo
          </button>
        )}
        {/* Served next to this site, not by it, so a plain link and a full page load. */}
        <a href={PHONE_APP_URL} className={state === "missing" ? buttonPrimary : buttonSecondary}>
          Open the phone app
        </a>
      </div>
      {state === "missing" ? (
        <p role="alert" className="mt-4">
          This server has no demo account.{" "}
          <Link ref={signUp} href="/login" className={textLink}>
            Create an account
          </Link>{" "}
          instead.
        </p>
      ) : state === "failed" || state === "offline" ? (
        <p role="alert" className="mt-4 text-error">
          {state === "failed" ? DEMO_FAILED : NO_ANSWER}
        </p>
      ) : (
        <p className="mt-4 text-sm text-muted">
          The demo opens a shared, read-only account. There is nothing to sign up for.
        </p>
      )}
    </div>
  );
}
