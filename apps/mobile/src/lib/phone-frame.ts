/** Narrower than this the app fills the window, as it does on a phone. */
export const FRAME_MIN_WIDTH = 700;

type Page = { width: number; topLevel: boolean; path: string };
type Build = { baseUrl: string | undefined; demo: boolean };

/** Where a wide window should go instead: the page that shows the app at phone size. */
export function frameAddress(page: Page, build: Build): string | undefined {
  if (!page.topLevel || page.width < FRAME_MIN_WIDTH) return undefined;
  const folder = `${(build.baseUrl ?? "").replace(/\/+$/, "")}/`;
  const demo = build.demo ? "&demo=1" : "";
  return `${folder}frame.html?path=${encodeURIComponent(page.path)}${demo}`;
}
