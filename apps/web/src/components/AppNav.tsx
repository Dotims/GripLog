"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/progress", label: "Progress" },
  { href: "/settings", label: "Settings" },
] as const;

function isCurrent(pathname: string | null, href: string): boolean {
  if (pathname === null) return false;
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/** pathname null renders the same links with none marked, which is what the static shell shows. */
export function NavLinks({ pathname }: { pathname: string | null }) {
  return (
    <ul className="flex md:flex-col md:gap-1">
      {LINKS.map((link) => {
        const current = isCurrent(pathname, link.href);
        return (
          <li key={link.href} className="flex-1 md:flex-none">
            <Link
              href={link.href}
              aria-current={current ? "page" : undefined}
              className="relative flex min-h-14 items-center justify-center border-t-2 border-transparent font-medium text-muted hover:text-ink aria-[current=page]:border-accent aria-[current=page]:font-semibold aria-[current=page]:text-ink md:min-h-11 md:justify-start md:rounded-control md:border-t-0 md:px-4 md:before:absolute md:before:inset-y-3 md:before:left-0 md:before:w-[3px] md:before:rounded-full md:hover:bg-surface md:aria-[current=page]:bg-surface-raised md:aria-[current=page]:before:bg-accent"
            >
              {link.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function CurrentNavLinks() {
  return <NavLinks pathname={usePathname()} />;
}
