"use client";

import { useState } from "react";

import { authClient } from "@/lib/auth";

import { buttonSecondary } from "./ui";

export function SignOutButton() {
  const [pending, setPending] = useState(false);
  return (
    <button
      type="button"
      className={buttonSecondary}
      disabled={pending}
      onClick={async () => {
        setPending(true);
        await authClient.signOut().catch(() => null);
        // A full load drops every cached query along with the session.
        window.location.assign("/login");
      }}
    >
      Sign out
    </button>
  );
}
