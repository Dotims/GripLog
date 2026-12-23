type BrowserScope = { crossOriginIsolated?: boolean; SharedArrayBuffer?: unknown };

/**
 * SQLite in a browser shares memory with its worker, and a browser allows that only on an
 * isolated page. Safari does not support the isolation mode the page is served with.
 */
export function canRunDatabase(scope: BrowserScope = globalThis): boolean {
  return scope.crossOriginIsolated === true && typeof scope.SharedArrayBuffer === "function";
}
