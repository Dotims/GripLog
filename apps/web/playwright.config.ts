import { defineConfig, devices } from "@playwright/test";

import { apiUrl, databaseUrl, demo, ports, webUrl } from "./e2e/env";

export default defineConfig({
  testDir: "./e2e",
  // Runs once the servers below answer: the demo button and the public pages need real data.
  globalSetup: "./e2e/global-setup.ts",
  outputDir: "./test-results",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: webUrl,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "npm run start -w @griplog/api",
      cwd: "../..",
      url: `${apiUrl}/health`,
      reuseExistingServer: !process.env.CI,
      env: {
        DATABASE_URL: databaseUrl,
        BETTER_AUTH_SECRET: "e2e-only-secret-not-used-anywhere-else-0123456789",
        BETTER_AUTH_URL: apiUrl,
        CORS_ORIGINS: webUrl,
        PORT: ports.api,
        DEMO_EMAIL: demo.email,
        SEED_TOKEN: demo.seedToken,
      },
    },
    {
      // Production build on purpose: caching and the standalone server only exist there.
      command: "npm run build -w @griplog/web && npm run start -w @griplog/web",
      cwd: "../..",
      url: `${webUrl}/login`,
      reuseExistingServer: !process.env.CI,
      timeout: 300_000,
      env: { API_URL: apiUrl, SITE_URL: webUrl, PORT: ports.web },
    },
  ],
});
