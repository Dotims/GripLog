// Entry point of the CDK app. Run through the scripts in package.json, e.g. `npm run synth`.
// Options go in as context, e.g. -c alertEmail=you@example.com -c monthlyBudgetUsd=25
// Others: web=false, databaseUrlSecret=<secret name>, maxApiInstances=5, repository=owner/name
import { App, Tags } from "aws-cdk-lib";
import { resolve } from "node:path";

import { CiStack } from "../lib/ci-stack";
import { APP_PREFIX, WEB_STATIC_PREFIX } from "../lib/edge";
import { GripLogStack } from "../lib/griplog-stack";

const app = new App();
const context = (key: string): string | undefined => app.node.tryGetContext(key);

const repoRoot = resolve(import.meta.dirname, "../..");
const env = {
  account: process.env.CDK_DEFAULT_ACCOUNT,
  region: context("region") ?? "eu-central-1",
};

const main = new GripLogStack(app, "GripLog", {
  env,
  description: "GripLog hosted demo: API, database, web dashboard and the CDN in front",
  repoRoot,
  web: context("web") !== "false",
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
  folders: [APP_PREFIX, WEB_STATIC_PREFIX],
  distribution: main.edge.distribution,
  seedToken: main.seedToken,
  mainStackName: main.stackName,
});

Tags.of(app).add("project", "griplog");
