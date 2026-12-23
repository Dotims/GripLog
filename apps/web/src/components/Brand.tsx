import Image from "next/image";
import Link from "next/link";

import logo from "../../public/logo.png";

type Props = {
  href?: string;
  prefetch?: boolean;
  /** A full page load instead of a client transition: the landing needs one to be isolated. */
  reload?: boolean;
};

export function Brand({ href, prefetch, reload }: Props) {
  const mark = (
    <>
      <Image src={logo} alt="" width={30} height={30} className="rounded-chip" />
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
