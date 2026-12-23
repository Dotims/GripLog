import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Brand } from "@/components/Brand";
import { LoginForm } from "@/components/LoginForm";
import { getSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to GripLog to see your feed, your progress and your workouts.",
};

/** Sends people who are already signed in to the feed; renders nothing otherwise. */
async function SignedInRedirect() {
  const session = await getSession();
  if (session.status === "signed-in") redirect("/");
  return null;
}

export default function LoginPage() {
  return (
    <main
      id="main"
      className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-5 py-10"
    >
      <Suspense fallback={null}>
        <SignedInRedirect />
      </Suspense>
      <div className="mb-10">
        <Brand />
      </div>
      <LoginForm />
    </main>
  );
}
