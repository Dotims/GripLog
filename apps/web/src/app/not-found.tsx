import type { Metadata } from "next";

import { Brand } from "@/components/Brand";
import { pageTitle, textLink } from "@/components/ui";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-5 py-10">
      <Brand />
      <h1 className={`${pageTitle} mt-10`}>This page does not exist.</h1>
      <p className="mt-3 text-muted">
        The address may be wrong, or the profile behind it is private.
      </p>
      <p className="mt-6">
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- the landing needs a full load */}
        <a href="/" className={textLink}>
          Go to GripLog
        </a>
      </p>
    </main>
  );
}
