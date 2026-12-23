import { defineConfig } from "vitest/config";

export default defineConfig({
  // Building a template reads the whole checkout to fingerprint the container images.
  test: { testTimeout: 60_000, hookTimeout: 120_000 },
});
