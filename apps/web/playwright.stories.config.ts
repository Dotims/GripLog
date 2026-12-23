import { defineConfig, devices } from "@playwright/test";

const port = process.env.STORYBOOK_PORT ?? "6006";

/** Opens every story of the built Storybook on its own: it has to render and to pass axe. */
export default defineConfig({
  testDir: "./.storybook",
  outputDir: "./test-results",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [["github"]] : [["list"]],
  use: { baseURL: `http://127.0.0.1:${port}` },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // The build is plain files, so the server every runner already has is enough.
    command: `python3 -m http.server ${port} --bind 127.0.0.1 --directory storybook-static`,
    url: `http://127.0.0.1:${port}/index.json`,
    reuseExistingServer: !process.env.CI,
    // It logs a line per file it serves.
    stdout: "ignore",
    stderr: "ignore",
  },
});
