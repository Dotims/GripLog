/** What `npm run lighthouse -w @griplog/web` loads, and what every page has to reach. */
export default {
  /** One run is noise, so each page is loaded this many times and its median is judged. */
  runs: 3,
  /** Signed out, in a browser with no cookies: "/" is the landing page there. */
  pages: [
    { name: "landing", path: "/" },
    { name: "login", path: "/login" },
    { name: "profile", path: "/u/alex" },
  ],
  /** Judged under Lighthouse's defaults: a phone screen, slow 4G and a CPU four times slower. */
  assertions: {
    accessibility: 100,
    performance: 75,
    largestContentfulPaintMs: 2500,
    cumulativeLayoutShift: 0.1,
  },
};
