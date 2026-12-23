/** Read on every call: one build serves whichever API and address the environment names at run time. */
export function apiUrl(): string {
  return (process.env.API_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}

/** Public address of the app, for absolute links in metadata. */
export function siteUrl(): string {
  return (process.env.SITE_URL ?? "http://localhost:3001").replace(/\/+$/, "");
}

/** Path of the phone app's browser build on this site, or null where none is served. */
export function phoneAppPath(): string | null {
  const path = process.env.PHONE_APP_PATH?.trim() ?? "";
  // Only a path on this origin: a frame from anywhere else would not share the page's isolation.
  return /^\/(?!\/)[\w\-./]*$/.test(path) ? path : null;
}
