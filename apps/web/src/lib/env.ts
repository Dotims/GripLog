/** Read on every call: one build serves whichever API and address the environment names at run time. */
export function apiUrl(): string {
  return (process.env.API_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}

/** Public address of the app, for absolute links in metadata. */
export function siteUrl(): string {
  return (process.env.SITE_URL ?? "http://localhost:3001").replace(/\/+$/, "");
}
