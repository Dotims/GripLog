import path from "node:path";

import type { NextConfig } from "next";

const repoRoot = path.join(import.meta.dirname, "../..");
const SHARP = ["../../node_modules/@img/**/*", "../../node_modules/sharp/**/*"];

const config: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: repoRoot,
  turbopack: { root: repoRoot },
  transpilePackages: ["@griplog/core"],
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // The only raster asset is a 7 kB logo, so the image optimizer would be dead weight in the container.
  images: { unoptimized: true },
  // sharp is tied to one libc. Without it next/og draws with its bundled WebAssembly renderer.
  outputFileTracingExcludes: { "next-server": SHARP, "/*": SHARP },
  // Pages rendered on demand stay in memory: the container's filesystem is read-only.
  experimental: { isrFlushToDisk: false },
  cacheLife: {
    // Public pages: refreshed in the background every minute, never served older than five.
    publicPage: { stale: 60, revalidate: 60, expire: 300 },
  },
};

export default config;
