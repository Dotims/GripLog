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
  /** Folder of the bucket the phone app's browser build is published to. */
  appPrefix: string;
  distribution: cloudfront.IDistribution;
  seedToken: secretsmanager.ISecret;
}

/** Lets one GitHub Actions job deploy, with short-lived credentials and no stored AWS keys. */
export class CiStack extends Stack {
  constructor(scope: Construct, id: string, props: CiStackProps) {
    super(scope, id, props);

    // GitHub signs a token for each job; AWS trusts that signature instead of a saved secret.
    const github = new iam.OidcProviderNative(this, "GitHub", {
      url: `https://${GITHUB}`,
      clientIds: ["sts.amazonaws.com"],
    });

    const deploy = new iam.Role(this, "Deploy", {
      description: "Taken by the deploy job of the GripLog repository on GitHub",
      maxSessionDuration: Duration.hours(1),
      assumedBy: new iam.WebIdentityPrincipal(github.oidcProviderArn, {
        StringEquals: {
          [`${GITHUB}:aud`]: "sts.amazonaws.com",
          [`${GITHUB}:sub`]: `repo:${props.repository}:environment:${props.environment}`,
        },
      }),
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
    // Publishing the phone app's browser build: its own folder of the bucket and nothing else.
    deploy.addToPolicy(
      new iam.PolicyStatement({
        actions: ["s3:ListBucket"],
        resources: [props.bucket.bucketArn],
        conditions: { StringLike: { "s3:prefix": [`${props.appPrefix}/*`] } },
      }),
    );
    deploy.addToPolicy(
      new iam.PolicyStatement({
        actions: ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"],
        resources: [props.bucket.arnForObjects(`${props.appPrefix}/*`)],
      }),
    );
    props.distribution.grantCreateInvalidation(deploy);
    // Refreshing the demo data needs the token the API checks.
    props.seedToken.grantRead(deploy);

    new CfnOutput(this, "DeployRoleArn", {
      value: deploy.roleArn,
      description: "Set as the repository variable AWS_DEPLOY_ROLE_ARN",
    });
  }
}
