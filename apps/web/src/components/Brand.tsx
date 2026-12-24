import Link from "next/link";

import { Mark } from "./Mark";

type Props = {
  href?: string;
  prefetch?: boolean;
  /** A full page load instead of a client transition: the landing needs one to be isolated. */
  reload?: boolean;
};

export function Brand({ href, prefetch, reload }: Props) {
  const mark = (
    <>
      <Mark />
      GripLog
    </>
  );
  const className = "inline-flex items-center gap-2.5 text-xl font-bold tracking-tight";
  if (!href) return <span className={className}>{mark}</span>;
  return reload ? (
    <a href={href} className={className}>
      {mark}
    </a>
  ) : (
    <Link href={href} prefetch={prefetch} className={className}>
      {mark}
    </Link>
  );
}
