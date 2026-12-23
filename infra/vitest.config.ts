import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Building a template fingerprints the checkout for the container images.
    testTimeout: 60_000,
    hookTimeout: 120_000,
    // A synth leaves a copy of the checkout there, with test files of other packages in it.
    exclude: [...configDefaults.exclude, "cdk.out/**"],
  },
});
