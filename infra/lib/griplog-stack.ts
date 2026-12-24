import { CfnOutput, Duration, RemovalPolicy, Stack, Token, type StackProps } from "aws-cdk-lib";
import * as apigwv2 from "aws-cdk-lib/aws-apigatewayv2";
import { HttpLambdaIntegration } from "aws-cdk-lib/aws-apigatewayv2-integrations";
import * as budgets from "aws-cdk-lib/aws-budgets";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import { Platform } from "aws-cdk-lib/aws-ecr-assets";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as logs from "aws-cdk-lib/aws-logs";
import * as secretsmanager from "aws-cdk-lib/aws-secretsmanager";
import type { Construct } from "constructs";

import { Alarms } from "./alarms";
import { Database } from "./database";
import { API_PATHS, APP_PREFIX, Edge, VIEWER_ADDRESS_HEADER } from "./edge";

/** The shared account visitors sign in to. The API keeps it read-only. */
export const DEMO_EMAIL = "demo@griplog.dev";
/** Sign-in and sign-up get a much smaller share of the gateway than everything else. */
export const CREDENTIAL_PATHS = [
  "/api/auth/sign-in/email",
  "/api/auth/sign-up/email",
  "/api/auth/sign-in/demo",
];

export interface GripLogStackProps extends StackProps {
  /** Root of the checkout: both container images are built from it. */
  repoRoot: string;
  /** Deploy the web dashboard. Without it the bare domain redirects to the phone app. */
  web: boolean;
  /** Where the budget alarm and the fault alarms write. None of them without it. */
  alertEmail?: string;
  /** Monthly spend, before credits, that the alarm watches. */
  monthlyBudgetUsd?: number;
  /** Name of a secret holding a Postgres URL. With it no network and no RDS instance are created. */
  externalDatabaseSecret?: string;
  /**
   * Most copies of the API that may run at once. Left out by default: a new AWS account allows
   * ten concurrent Lambda executions in total and refuses to reserve any of them.
   */
  maxApiInstances?: number;
}

export class GripLogStack extends Stack {
  readonly edge: Edge;
  readonly seedToken: secretsmanager.Secret;

  constructor(scope: Construct, id: string, props: GripLogStackProps) {
    super(scope, id, props);
    if (Token.isUnresolved(this.region)) throw new Error("Give the stack a region.");

    const secret = (name: string, description: string) =>
      new secretsmanager.Secret(this, name, {
        description,
        generateSecretString: { excludePunctuation: true, passwordLength: 48 },
      });
    const authSecret = secret("AuthSecret", "Signs GripLog sessions");
    const originSecret = secret("OriginSecret", "Proves a request to GripLog came through the CDN");
    this.seedToken = secret("SeedToken", "Lets the deploy pipeline refresh the GripLog demo data");

    // One gateway for both servers, so the CDN has a single origin to protect.
    const httpApi = new apigwv2.HttpApi(this, "HttpApi", {
      apiName: "griplog",
      description: "API paths go to the API, the rest to the web dashboard",
      createDefaultStage: false,
    });
    // The global brake: whatever the per-caller limits inside the API miss stops here.
    const stage = new apigwv2.HttpStage(this, "Stage", {
      httpApi,
      stageName: "$default",
      autoDeploy: true,
      throttle: { rateLimit: 25, burstLimit: 50 },
    });

    this.edge = new Edge(this, "Edge", { httpApi, originSecret, web: props.web });

    const database = props.externalDatabaseSecret
      ? undefined
      : new Database(this, "Database", {
          availabilityZones: [`${this.region}a`, `${this.region}b`],
        });
    const databaseUrl =
      database?.url ??
      secretsmanager.Secret.fromSecretNameV2(
        this,
        "ExternalDatabase",
        props.externalDatabaseSecret!,
      ).secretValue.unsafeUnwrap();

    const logGroup = (name: string) =>
      new logs.LogGroup(this, name, {
        retention: logs.RetentionDays.ONE_MONTH,
        removalPolicy: RemovalPolicy.DESTROY,
      });
    const image = (dockerfile: string, otherApp: string) =>
      lambda.DockerImageCode.fromImageAsset(props.repoRoot, {
        file: dockerfile,
        platform: Platform.LINUX_AMD64,
        // The other app's code is not part of this image, so its changes do not rebuild it.
        exclude: [`apps/${otherApp}/*`, `!apps/${otherApp}/package.json`],
      });

    const api = new lambda.DockerImageFunction(this, "Api", {
      description: "GripLog API: the Hono server behind the Lambda Web Adapter",
      code: image("apps/api/Dockerfile", "web"),
      architecture: lambda.Architecture.X86_64,
      memorySize: 512,
      // The gateway gives up after 30 seconds.
      timeout: Duration.seconds(29),
      reservedConcurrentExecutions: props.maxApiInstances,
      logGroup: logGroup("ApiLogs"),
      ...(database && {
        vpc: database.vpc,
        vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_ISOLATED },
        securityGroups: [database.clients],
      }),
      environment: {
        DATABASE_URL: databaseUrl,
        // Every running copy holds its own connections; a small instance has about 80 to give.
        DATABASE_POOL_MAX: "2",
        BETTER_AUTH_SECRET: authSecret.secretValue.unsafeUnwrap(),
        BETTER_AUTH_URL: this.edge.url,
        CORS_ORIGINS: this.edge.url,
        CLIENT_IP_HEADER: VIEWER_ADDRESS_HEADER,
        ORIGIN_SECRET: originSecret.secretValue.unsafeUnwrap(),
        DEMO_EMAIL,
        SEED_TOKEN: this.seedToken.secretValue.unsafeUnwrap(),
        SIGNUP_DAILY_CAP: "50",
        AWS_LWA_ENABLE_COMPRESSION: "true",
      },
    });

    const toApi = new HttpLambdaIntegration("ApiIntegration", api);
    for (const path of API_PATHS) {
      httpApi.addRoutes({
        path: path.replace("/*", "/{proxy+}"),
        methods: [apigwv2.HttpMethod.ANY],
        integration: toApi,
      });
    }
    const credentialRoutes = CREDENTIAL_PATHS.flatMap((path) =>
      httpApi.addRoutes({ path, methods: [apigwv2.HttpMethod.POST], integration: toApi }),
    );
    // Guessing passwords from many addresses at once is capped here, whatever the caller's address.
    (stage.node.defaultChild as apigwv2.CfnStage).routeSettings = Object.fromEntries(
      CREDENTIAL_PATHS.map((path) => [
        `POST ${path}`,
        { ThrottlingRateLimit: 5, ThrottlingBurstLimit: 10 },
      ]),
    );
    stage.node.addDependency(...credentialRoutes);

    const web =
      props.web &&
      new lambda.DockerImageFunction(this, "Web", {
        description: "GripLog web dashboard: Next.js behind the Lambda Web Adapter",
        code: image("apps/web/Dockerfile", "api"),
        architecture: lambda.Architecture.X86_64,
        memorySize: 1024,
        timeout: Duration.seconds(29),
        logGroup: logGroup("WebLogs"),
        environment: {
          // Server-side rendering calls the API the way a browser would, through the CDN.
          API_URL: this.edge.url,
          SITE_URL: this.edge.url,
          // Where the CDN serves the phone app, which the landing page runs in a frame.
          PHONE_APP_PATH: `/${APP_PREFIX}/`,
          AWS_LWA_ENABLE_COMPRESSION: "true",
        },
      });
    if (web) {
      new apigwv2.HttpRoute(this, "WebRoute", {
        httpApi,
        routeKey: apigwv2.HttpRouteKey.DEFAULT,
        integration: new HttpLambdaIntegration("WebIntegration", web),
      });
    }

    if (props.alertEmail) {
      new Alarms(this, "Alarms", {
        email: props.alertEmail,
        servers: { API: api, ...(web && { dashboard: web }) },
        httpApi,
        database: database?.instance,
      });

      const subscribers = [{ subscriptionType: "EMAIL", address: props.alertEmail }];
      const notify = (notificationType: "ACTUAL" | "FORECASTED", threshold: number) => ({
        notification: {
          notificationType,
          comparisonOperator: "GREATER_THAN",
          threshold,
          thresholdType: "PERCENTAGE",
        },
        subscribers,
      });
      new budgets.CfnBudget(this, "Budget", {
        budget: {
          budgetName: "griplog-monthly",
          budgetType: "COST",
          timeUnit: "MONTHLY",
          budgetLimit: { amount: props.monthlyBudgetUsd ?? 25, unit: "USD" },
          // Count what is used, not what is billed: free-tier credits would hide a runaway cost.
          costTypes: { includeCredit: false, includeRefund: false },
        },
        notificationsWithSubscribers: [notify("ACTUAL", 80), notify("FORECASTED", 100)],
      });
      new CfnOutput(this, "AlertEmail", {
        value: props.alertEmail,
        description: "Read by the Deploy workflow, which would remove the alarms without it",
      });
    }

    new CfnOutput(this, "Url", { value: this.edge.url, description: "Public address" });
    new CfnOutput(this, "StaticBucket", {
      value: this.edge.bucket.bucketName,
      description: "The phone app's browser build goes under app/",
    });
    new CfnOutput(this, "DistributionId", { value: this.edge.distribution.distributionId });
    new CfnOutput(this, "SeedTokenSecret", {
      value: this.seedToken.secretArn,
      description: "Read by the demo seeding step",
    });
  }
}
