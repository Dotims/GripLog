// Entry point of the CDK app. Run through the scripts in package.json, e.g. `npm run synth`.
// Options go in as context, e.g. -c alertEmail=you@example.com -c monthlyBudgetUsd=25
// Others: web=false, databaseUrlSecret=<secret name>, maxApiInstances=5, repository=owner/name
import { App, Tags } from "aws-cdk-lib";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";

import { CiStack } from "../lib/ci-stack";
import { APP_PREFIX } from "../lib/edge";
import { GripLogStack } from "../lib/griplog-stack";

const app = new App();
const context = (key: string): string | undefined => app.node.tryGetContext(key);

const repoRoot = resolve(import.meta.dirname, "../..");
const env = {
  account: process.env.CDK_DEFAULT_ACCOUNT,
  region: context("region") ?? "eu-central-1",
};
// The dashboard is deployed as soon as the repository can build its image.
const web = context("web") ?? String(existsSync(join(repoRoot, "apps/web/Dockerfile")));

const main = new GripLogStack(app, "GripLog", {
  env,
  description: "GripLog hosted demo: API, database, web dashboard and the CDN in front",
  repoRoot,
  web: web === "true",
  alertEmail: context("alertEmail"),
  monthlyBudgetUsd: Number(context("monthlyBudgetUsd") ?? 25),
  externalDatabaseSecret: context("databaseUrlSecret"),
  maxApiInstances: context("maxApiInstances") ? Number(context("maxApiInstances")) : undefined,
});

new CiStack(app, "GripLogCi", {
  env,
  description: "GripLog: the role GitHub Actions deploys with",
  repository: context("repository") ?? "Dotims/GripLog",
  environment: context("environment") ?? "production",
  bucket: main.edge.bucket,
  appPrefix: APP_PREFIX,
  distribution: main.edge.distribution,
  seedToken: main.seedToken,
  mainStackName: main.stackName,
});

Tags.of(app).add("project", "griplog");
