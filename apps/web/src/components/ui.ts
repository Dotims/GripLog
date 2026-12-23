const control =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-4 font-semibold transition-colors disabled:cursor-default disabled:opacity-50";

/** Dark ink on the accent: white on it only reaches 3.3:1. */
export const buttonPrimary = `${control} bg-accent text-on-accent hover:bg-accent-pressed`;
export const buttonSecondary = `${control} bg-surface-raised text-ink hover:bg-surface-alt`;
export const buttonGhost = `${control} text-muted hover:bg-surface hover:text-ink`;

export const input =
  "h-12 w-full rounded-control border border-transparent bg-surface-raised px-4 text-ink placeholder:text-muted";

export const card = "rounded-card bg-surface p-5 sm:p-6";

export const pageTitle = "text-3xl font-bold tracking-tight text-balance sm:text-4xl";

export const textLink = "underline decoration-muted underline-offset-4 hover:decoration-ink";
