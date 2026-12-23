import Image from "next/image";
import Link from "next/link";

import logo from "../../public/logo.png";

export function Brand({ href, prefetch }: { href?: string; prefetch?: boolean }) {
  const mark = (
    <>
      <Image src={logo} alt="" width={30} height={30} className="rounded-chip" />
      GripLog
    </>
  );
  const className = "inline-flex items-center gap-2.5 text-xl font-bold tracking-tight";
  return href ? (
    <Link href={href} prefetch={prefetch} className={className}>
      {mark}
    </Link>
  ) : (
    <span className={className}>{mark}</span>
  );
}
