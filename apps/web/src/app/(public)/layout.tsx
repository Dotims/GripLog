import Link from "next/link";
import type { ReactNode } from "react";

import { Brand } from "@/components/Brand";
import { buttonSecondary } from "@/components/ui";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-5">
      <header className="flex items-center justify-between gap-4 py-5">
        <Brand href="/" prefetch={false} />
        <Link href="/login" prefetch={false} className={buttonSecondary}>
          Sign in
        </Link>
      </header>
      <main id="main" className="flex-1 pt-6 pb-16">
        {children}
      </main>
      <footer className="border-t border-hairline py-6 text-sm text-muted">
        Logged with GripLog, a workout log with progress charts.
      </footer>
    </div>
  );
}
