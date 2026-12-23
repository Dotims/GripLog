// Only a browser build on a plain file host has to isolate itself: see browser-isolation.web.ts.
export function isolating(): boolean {
  return false;
}
