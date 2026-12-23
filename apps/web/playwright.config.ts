import { defineConfig, devices } from "@playwright/test";

const apiPort = process.env.E2E_API_PORT ?? "3000";
const webPort = process.env.E2E_WEB_PORT ?? "3001";
const apiUrl = `http://localhost:${apiPort}`;
const webUrl = `http://localhost:${webPort}`;
// The API migrates this database when it starts; tests add their own accounts and never truncate.
const databaseUrl =
  process.env.E2E_DATABASE_URL ?? "postgres://griplog:griplog@localhost:5440/griplog_test";

export default defineConfig({
  testDir: "./e2e",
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
        PORT: apiPort,
      },
    },
    {
      // Production build on purpose: caching and the standalone server only exist there.
      command: "npm run build -w @griplog/web && npm run start -w @griplog/web",
      cwd: "../..",
      url: `${webUrl}/login`,
      reuseExistingServer: !process.env.CI,
      timeout: 300_000,
      env: { API_URL: apiUrl, SITE_URL: webUrl, PORT: webPort },
    },
  ],
});
