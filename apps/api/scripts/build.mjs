// Bundles the server and the migration runner into single files, so the image needs no node_modules.
// The demo seed stays out: it is a development tool and has no place in a production image.
import { build } from "esbuild";

await build({
  entryPoints: {
    index: "src/index.ts",
    migrate: "src/db/migrate.ts",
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
