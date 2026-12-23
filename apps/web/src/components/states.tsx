import type { ReactNode } from "react";

import { buttonSecondary, card } from "./ui";

export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`animate-pulse rounded-chip bg-surface-alt ${className}`} />
  );
}

/** Wraps skeleton blocks so assistive tech hears one "loading" instead of nothing. */
export function Loading({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="status">
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className={card}>
      <p className="font-semibold">{title}</p>
      {children ? <p className="mt-1 text-muted">{children}</p> : null}
    </div>
  );
}

export function ErrorState({
  title,
  onRetry,
  children,
}: {
  title: string;
  onRetry?: () => void;
  children?: ReactNode;
}) {
  return (
    <div role="alert" className={card}>
      <p className="font-semibold">{title}</p>
      <p className="mt-1 text-muted">{children ?? "Check your connection and try again."}</p>
      {onRetry ? (
        <button type="button" className={`${buttonSecondary} mt-4`} onClick={onRetry}>
          Try again
        </button>
      ) : null}
    </div>
  );
}
