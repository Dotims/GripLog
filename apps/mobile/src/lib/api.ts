/**
 * A configured address that starts with "/" means the site the page came from, so one browser
 * build works behind any domain. Only a browser has such a site; a phone needs the full address.
 */
export function resolveApiUrl(configured: string | undefined, pageOrigin: string | undefined) {
  const address = configured?.trim() || "http://localhost:3000";
  const absolute = address.startsWith("/") && pageOrigin ? pageOrigin + address : address;
  return absolute.replace(/\/+$/, "");
}

/** Base URL of the GripLog API, set per machine in apps/mobile/.env. */
export const API_URL = resolveApiUrl(
  process.env.EXPO_PUBLIC_API_URL,
  (globalThis as { location?: { origin?: string } }).location?.origin,
);

const NETWORK_FAILURE =
  /network request failed|fetch failed|failed to connect|connectexception|unable to resolve host|timed? ?out/i;

/** Readable messages for low-level failures such as raw Java exceptions on Android. */
export function readableError(error: unknown, fallback = "Something went wrong"): string {
  const message = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  if (!message) return fallback;
  if (NETWORK_FAILURE.test(message)) return "Can't reach the GripLog server";
  return message;
}
