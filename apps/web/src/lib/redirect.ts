const ORIGIN = "http://griplog.invalid";

/** Keeps a post-login target only if it stays on this site, so ?next= cannot send people elsewhere. */
export function safeRedirectPath(target: string | null | undefined, fallback = "/"): string {
  if (!target || !target.startsWith("/") || target.startsWith("//") || target.includes("\\")) {
    return fallback;
  }
  try {
    const url = new URL(target, ORIGIN);
    if (url.origin !== ORIGIN || url.pathname.startsWith("/login")) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}

export function loginPath(from: string): string {
  const next = safeRedirectPath(from);
  return next === "/" ? "/login" : `/login?next=${encodeURIComponent(next)}`;
}
