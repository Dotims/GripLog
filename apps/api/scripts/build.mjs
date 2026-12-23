// Bundles the server and its one-off commands into single files, so the image needs no node_modules.
import { build } from "esbuild";

await build({
  entryPoints: {
    index: "src/index.ts",
    migrate: "src/db/migrate.ts",
    "seed-demo": "src/db/seed-demo.ts",
  },
  outdir: "dist",
  outExtension: { ".js": ".mjs" },
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  sourcemap: "linked",
  legalComments: "none",
  // Some dependencies still call require(); an ESM bundle has to provide it.
  banner: {
    js: 'import { createRequire as __createRequire } from "node:module"; const require = __createRequire(import.meta.url);',
  },
  logLevel: "info",
});
