import { CfnOutput, Duration, Stack, type StackProps } from "aws-cdk-lib";
import type * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import * as iam from "aws-cdk-lib/aws-iam";
import type * as s3 from "aws-cdk-lib/aws-s3";
import type * as secretsmanager from "aws-cdk-lib/aws-secretsmanager";
import type { Construct } from "constructs";

const GITHUB = "token.actions.githubusercontent.com";

export interface CiStackProps extends StackProps {
  /** owner/name of the repository on GitHub. */
  repository: string;
  /** GitHub environment the deploy job runs in; only that job can take the role. */
  environment: string;
  bucket: s3.IBucket;
  /** Folders of the bucket the browser builds are published to. */
  folders: string[];
  distribution: cloudfront.IDistribution;
  seedToken: secretsmanager.ISecret;
  /** Name of the stack whose outputs say where the deployment lives. */
  mainStackName: string;
  /** The only branch whose copy of the workflows is trusted. */
  branch?: string;
}

/**
 * Lets GitHub Actions deploy and refresh the demo data, with short-lived credentials and no
 * stored AWS keys. Two roles: the daily refresh gets one that cannot change anything in AWS.
 */
export class CiStack extends Stack {
  constructor(scope: Construct, id: string, props: CiStackProps) {
    super(scope, id, props);

    // GitHub signs a token for each job; AWS trusts that signature instead of a saved secret.
    const github = new iam.OidcProviderNative(this, "GitHub", {
      url: `https://${GITHUB}`,
      clientIds: ["sts.amazonaws.com"],
    });

    // Who a job is to AWS: the repository, where it runs, and the workflow file with the branch
    // that file was read from. The last part is not in GitHub's default subject; the repository
    // is set up to add it (see README.md). A copy of the workflow edited on another branch, or
    // started by hand from one, is a different subject and gets nothing.
    const branch = `refs/heads/${props.branch ?? "main"}`;
    const jobOf = (workflow: string, runsIn: string) =>
      new iam.WebIdentityPrincipal(github.oidcProviderArn, {
        StringEquals: {
          [`${GITHUB}:aud`]: "sts.amazonaws.com",
          [`${GITHUB}:sub`]:
            `repo:${props.repository}:${runsIn}:job_workflow_ref:` +
            `${props.repository}/.github/workflows/${workflow}@${branch}`,
        },
      });

    const deploy = new iam.Role(this, "Deploy", {
      description: "Taken by the deploy job of the GripLog repository on GitHub",
      maxSessionDuration: Duration.hours(1),
      assumedBy: jobOf("deploy.yml", `environment:${props.environment}`),
    });

    // `cdk deploy` works through the roles `cdk bootstrap` made; this role may only step into them.
    deploy.addToPolicy(
      new iam.PolicyStatement({
        actions: ["sts:AssumeRole"],
        resources: [
          `arn:${this.partition}:iam::${this.account}:role/cdk-hnb659fds-*-${this.account}-${this.region}`,
        ],
      }),
    );
    // The address the alarms write to is kept in the deployed stack, not in the repository.
    const readMainStack = new iam.PolicyStatement({
      actions: ["cloudformation:DescribeStacks"],
      resources: [
        this.formatArn({
          service: "cloudformation",
          resource: "stack",
          resourceName: `${props.mainStackName}/*`,
        }),
      ],
    });
    deploy.addToPolicy(readMainStack);
    // Publishing the browser builds: their own folders of the bucket and nothing else.
    deploy.addToPolicy(
      new iam.PolicyStatement({
        actions: ["s3:ListBucket"],
        resources: [props.bucket.bucketArn],
        conditions: { StringLike: { "s3:prefix": props.folders.map((folder) => `${folder}/*`) } },
      }),
    );
    deploy.addToPolicy(
      new iam.PolicyStatement({
        actions: ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"],
        resources: props.folders.map((folder) => props.bucket.arnForObjects(`${folder}/*`)),
      }),
    );
    props.distribution.grantCreateInvalidation(deploy);
    // Refreshing the demo data needs the token the API checks.
    props.seedToken.grantRead(deploy);

    new CfnOutput(this, "DeployRoleArn", {
      value: deploy.roleArn,
      description: "Set as the repository variable AWS_DEPLOY_ROLE_ARN",
    });

    // The daily refresh of the demo data: finds the deployment, reads the token, changes nothing.
    const seed = new iam.Role(this, "Seed", {
      description: "Taken by the scheduled job that refreshes GripLog's demo data",
      maxSessionDuration: Duration.hours(1),
      assumedBy: jobOf("demo-data.yml", `ref:${branch}`),
    });
    seed.addToPolicy(readMainStack);
    props.seedToken.grantRead(seed);

    new CfnOutput(this, "SeedRoleArn", {
      value: seed.roleArn,
      description: "Set as the repository variable AWS_SEED_ROLE_ARN",
    });
  }
}
