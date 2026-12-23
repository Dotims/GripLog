import { IS_STATIC_HOST } from "@/lib/static-host";

const TRIED = "griplog-isolation-tried";

type Page = { staticHost: boolean; isolated: boolean; workers: boolean; tried: boolean };

/** Whether to put the worker in front of the page and load it again: once, and only where it helps. */
export function shouldIsolate(page: Page): boolean {
  return page.staticHost && !page.isolated && page.workers && !page.tried;
}

let underWay = false;

/**
 * True while the page is about to load again. A file host sends no isolation headers, so a
 * service worker adds them, and it takes a second load for the page to come through it.
 */
export function isolating(): boolean {
  if (underWay) return true;
  const start = shouldIsolate({
    staticHost: IS_STATIC_HOST,
    isolated: globalThis.crossOriginIsolated === true,
    workers: "serviceWorker" in navigator,
    tried: sessionStorage.getItem(TRIED) !== null,
  });
  if (!start) return false;

  underWay = true;
  // Marked first: a browser that stays unisolated is told so instead of loading for ever.
  sessionStorage.setItem(TRIED, "1");
  const again = () => window.location.reload();
  const folder = `${(process.env.EXPO_BASE_URL ?? "").replace(/\/+$/, "")}/`;
  navigator.serviceWorker
    .register(`${folder}isolate.js`)
    .then(() => navigator.serviceWorker.ready)
    .then(() => {
      if (navigator.serviceWorker.controller) again();
      else navigator.serviceWorker.addEventListener("controllerchange", again, { once: true });
    })
    .catch(again);
  return true;
}
