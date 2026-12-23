"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import { authClient } from "@/lib/auth";
import { DEMO_FAILED, DEMO_MISSING, NO_ANSWER, startDemo } from "@/lib/demo";
import { safeRedirectPath } from "@/lib/redirect";

import { buttonGhost, buttonPrimary, buttonSecondary, input, pageTitle } from "./ui";

type Outcome = { error: { message?: string } | null; demoMissing?: boolean };

async function demo(): Promise<Outcome> {
  const outcome = await startDemo();
  if (outcome === "started") return { error: null };
  if (outcome === "failed") return { error: { message: DEMO_FAILED } };
  return { error: { message: DEMO_MISSING }, demoMissing: true };
}

const field = "mb-4 grid grid-cols-1 gap-2";
const label = "text-sm font-medium text-muted";

export function LoginForm() {
  const [mode, setMode] = useState<"signIn" | "signUp">("signIn");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [demoMissing, setDemoMissing] = useState(false);
  const nameId = useId();
  const emailId = useId();
  const passwordId = useId();
  const errorId = useId();
  const modeToggle = useRef<HTMLButtonElement>(null);

  // The demo button is removed while it holds focus, so focus moves on to its neighbour.
  useEffect(() => {
    if (demoMissing) modeToggle.current?.focus();
  }, [demoMissing]);

  const run = async (request: () => Promise<Outcome>) => {
    setPending(true);
    setError(null);
    try {
      const result = await request();
      if (result.error) {
        setError(result.error.message ?? "That did not work. Try again.");
        if (result.demoMissing) setDemoMissing(true);
        setPending(false);
        return;
      }
      // A full load, so the server renders the dashboard with the new cookie.
      const next = new URLSearchParams(window.location.search).get("next");
      window.location.assign(safeRedirectPath(next));
    } catch {
      setError(NO_ANSWER);
      setPending(false);
    }
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void run(() =>
      mode === "signIn"
        ? authClient.signIn.email({ email, password })
        : authClient.signUp.email({ email, password, name }),
    );
  };

  return (
    <form onSubmit={onSubmit} aria-describedby={error ? errorId : undefined}>
      <h1 className={`${pageTitle} mb-7`}>{mode === "signIn" ? "Sign in" : "Create an account"}</h1>
      {mode === "signUp" ? (
        <div className={field}>
          <label htmlFor={nameId} className={label}>
            Name
          </label>
          <input
            id={nameId}
            className={input}
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />
        </div>
      ) : null}
      <div className={field}>
        <label htmlFor={emailId} className={label}>
          Email
        </label>
        <input
          id={emailId}
          className={input}
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </div>
      <div className={field}>
        <label htmlFor={passwordId} className={label}>
          Password
        </label>
        <input
          id={passwordId}
          className={input}
          type="password"
          autoComplete={mode === "signIn" ? "current-password" : "new-password"}
          minLength={8}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
      </div>
      {error ? (
        <p id={errorId} role="alert" className="mb-4 text-error">
          {error}
        </p>
      ) : null}
      <div className="mt-6 grid grid-cols-1 gap-3">
        <button type="submit" className={buttonPrimary} disabled={pending}>
          {mode === "signIn" ? "Sign in" : "Create account"}
        </button>
        {demoMissing ? null : (
          <button
            type="button"
            className={buttonSecondary}
            disabled={pending}
            onClick={() => void run(demo)}
          >
            Try the demo
          </button>
        )}
        <button
          ref={modeToggle}
          type="button"
          className={buttonGhost}
          disabled={pending}
          onClick={() => {
            setError(null);
            setMode(mode === "signIn" ? "signUp" : "signIn");
          }}
        >
          {mode === "signIn" ? "Create an account" : "I already have an account"}
        </button>
      </div>
    </form>
  );
}
