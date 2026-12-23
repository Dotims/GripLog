import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { CurrentNavLinks, NavLinks } from "@/components/AppNav";
import { Brand } from "@/components/Brand";
import { Providers } from "@/components/Providers";
import { SignOutButton } from "@/components/SignOutButton";
import { Skeleton } from "@/components/states";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** The proxy only checks that a cookie exists; this asks the API whether it is still valid. */
async function Account() {
  const session = await getSession();
  if (session.status === "signed-out") redirect("/login");
  return (
    <>
      {session.status === "signed-in" ? (
        <p className="hidden truncate text-sm text-muted md:block">{session.user.name}</p>
      ) : null}
      <SignOutButton />
    </>
  );
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <Providers>
      <div className="md:grid md:min-h-dvh md:grid-cols-[15.5rem_minmax(0,1fr)]">
        <header className="flex items-center justify-between gap-4 border-b border-hairline px-5 py-3 md:sticky md:top-0 md:h-dvh md:flex-col md:items-stretch md:justify-start md:gap-7 md:border-r md:border-b-0 md:px-4 md:py-7">
          <div className="md:px-2">
            <Brand href="/" />
          </div>
          <nav
            aria-label="Main"
            className="fixed inset-x-0 bottom-0 z-10 border-t border-hairline bg-background pb-[env(safe-area-inset-bottom)] md:static md:border-t-0 md:pb-0"
          >
            <Suspense fallback={<NavLinks pathname={null} />}>
              <CurrentNavLinks />
            </Suspense>
          </nav>
          <div className="grid grid-cols-1 gap-3 md:mt-auto md:px-2">
            <Suspense fallback={<Skeleton className="h-11 w-24 rounded-control" />}>
              <Account />
            </Suspense>
          </div>
        </header>
        <main id="main" className="w-full max-w-5xl px-5 pt-7 pb-28 md:px-12 md:pt-10 md:pb-20">
          {children}
        </main>
      </div>
    </Providers>
  );
}
