import { execFileSync } from "node:child_process";
import path from "node:path";

import type { FullConfig } from "@playwright/test";

import { apiUrl, demo } from "./env";

/** Fills the demo account and three public athletes through the running API, as a deployment does. */
export default function seedDemo(config: FullConfig) {
  if (!config.configFile)
    throw new Error("The seeder needs the config file to find the repository.");
  execFileSync("npm", ["run", "db:seed-demo", "-w", "@griplog/api", "--", "--url", apiUrl], {
    cwd: path.join(path.dirname(config.configFile), "../.."),
    env: { ...process.env, DEMO_EMAIL: demo.email, SEED_TOKEN: demo.seedToken },
    stdio: "inherit",
    timeout: 300_000,
  });
}
