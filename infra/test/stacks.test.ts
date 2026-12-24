import { App } from "aws-cdk-lib";
import { Match, Template } from "aws-cdk-lib/assertions";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { CiStack } from "../lib/ci-stack";
import { APP_PREFIX, WEB_STATIC_PREFIX } from "../lib/edge";
import { GripLogStack, type GripLogStackProps } from "../lib/griplog-stack";

const repoRoot = resolve(import.meta.dirname, "../..");
const env = { account: "111111111111", region: "eu-central-1" };

function synth(options: Partial<GripLogStackProps> = {}) {
  // Without staging the images are fingerprinted in place instead of copied for every test.
  const app = new App({ context: { "aws:cdk:disable-asset-staging": true } });
  const main = new GripLogStack(app, "GripLog", { env, repoRoot, web: false, ...options });
  const ci = new CiStack(app, "GripLogCi", {
    env,
    repository: "octo/griplog",
    environment: "production",
    bucket: main.edge.bucket,
    folders: [APP_PREFIX, WEB_STATIC_PREFIX],
    distribution: main.edge.distribution,
    seedToken: main.seedToken,
    mainStackName: main.stackName,
  });
  return { main: Template.fromStack(main), ci: Template.fromStack(ci) };
}

type Behavior = {
  PathPattern?: string;
  CachePolicyId: string;
  ViewerProtocolPolicy: string;
  FunctionAssociations?: unknown[];
  ResponseHeadersPolicyId?: unknown;
  TargetOriginId: string;
};
function distribution(template: Template) {
  const [found] = Object.values(template.findResources("AWS::CloudFront::Distribution"));
  const config = found!.Properties.DistributionConfig;
  return {
    origins: config.Origins as {
      Id: string;
      DomainName: unknown;
      OriginCustomHeaders?: unknown[];
    }[],
    fallback: config.DefaultCacheBehavior as Behavior,
    behaviors: config.CacheBehaviors as Behavior[],
    groups: (config.OriginGroups?.Items ?? []) as {
      Id: string;
      FailoverCriteria: { StatusCodes: { Items: number[] } };
      Members: { Items: { OriginId: string }[] };
    }[],
  };
}
/** The managed policy that turns caching off. */
const NO_CACHE = "4135ea2d-6df8-44a3-9df3-4b5a84be39ad";

const { main, ci } = synth({ alertEmail: "alerts@example.com" });

describe("the database", () => {
  it("is a small encrypted Postgres 17 that nothing outside can reach", () => {
    main.hasResourceProperties("AWS::RDS::DBInstance", {
      Engine: "postgres",
      EngineVersion: "17",
      DBInstanceClass: "db.t4g.micro",
      AllocatedStorage: "20",
      StorageEncrypted: true,
      PubliclyAccessible: false,
      MultiAZ: false,
    });
  });

  it("lives in a network with no way out, so there is no NAT gateway to pay for", () => {
    main.resourceCountIs("AWS::EC2::NatGateway", 0);
    main.resourceCountIs("AWS::EC2::InternetGateway", 0);
    main.resourceCountIs("AWS::EC2::Subnet", 2);
  });

  it("accepts connections from the API only", () => {
    main.resourceCountIs("AWS::EC2::SecurityGroupIngress", 1);
    main.hasResourceProperties("AWS::EC2::SecurityGroupIngress", {
      IpProtocol: "tcp",
      SourceSecurityGroupId: Match.anyValue(),
      CidrIp: Match.absent(),
    });
  });

  it("keeps a day of backups, the most an AWS free plan account may ask for", () => {
    main.hasResourceProperties("AWS::RDS::DBInstance", { BackupRetentionPeriod: 1 });
  });

  it("survives the stack: deleting it leaves a snapshot", () => {
    main.hasResource("AWS::RDS::DBInstance", { DeletionPolicy: "Snapshot" });
  });

  it("can be swapped for a database kept elsewhere", () => {
    const external = synth({ externalDatabaseSecret: "griplog/database-url" }).main;

    external.resourceCountIs("AWS::RDS::DBInstance", 0);
    external.resourceCountIs("AWS::EC2::VPC", 0);
    external.hasResourceProperties("AWS::Lambda::Function", {
      PackageType: "Image",
      VpcConfig: Match.absent(),
    });
  });
});

describe("the API", () => {
  it("runs as a container inside the database's network", () => {
    main.hasResourceProperties("AWS::Lambda::Function", {
      PackageType: "Image",
      Architectures: ["x86_64"],
      VpcConfig: Match.objectLike({ SubnetIds: Match.anyValue() }),
    });
  });

  it("gets every setting a public deployment needs", () => {
    const [api] = Object.values(
      main.findResources("AWS::Lambda::Function", { Properties: { PackageType: "Image" } }),
    );
    const variables = api!.Properties.Environment.Variables as Record<string, unknown>;

    expect(Object.keys(variables).sort()).toEqual([
      "AWS_LWA_ENABLE_COMPRESSION",
      "BETTER_AUTH_SECRET",
      "BETTER_AUTH_URL",
      "CLIENT_IP_HEADER",
      "CORS_ORIGINS",
      "DATABASE_POOL_MAX",
      "DATABASE_URL",
      "DEMO_EMAIL",
      "ORIGIN_SECRET",
      "SEED_TOKEN",
      "SIGNUP_DAILY_CAP",
    ]);
    expect(variables.CLIENT_IP_HEADER).toBe("x-viewer-address");
    expect(variables.DEMO_EMAIL).toBe("demo@griplog.dev");
    expect(JSON.stringify(variables.DATABASE_URL)).toContain("sslmode=require");
  });

  it("can be capped to a number of running copies where the account allows it", () => {
    const image = { PackageType: "Image" };

    main.hasResourceProperties("AWS::Lambda::Function", {
      ...image,
      ReservedConcurrentExecutions: Match.absent(),
    });
    synth({ maxApiInstances: 5 }).main.hasResourceProperties("AWS::Lambda::Function", {
      ...image,
      ReservedConcurrentExecutions: 5,
    });
  });

  it("is throttled at the gateway, sign-in and sign-up harder than the rest", () => {
    main.hasResourceProperties("AWS::ApiGatewayV2::Stage", {
      StageName: "$default",
      DefaultRouteSettings: { ThrottlingRateLimit: 25, ThrottlingBurstLimit: 50 },
      RouteSettings: {
        "POST /api/auth/sign-in/email": { ThrottlingRateLimit: 5, ThrottlingBurstLimit: 10 },
        "POST /api/auth/sign-up/email": { ThrottlingRateLimit: 5, ThrottlingBurstLimit: 10 },
        "POST /api/auth/sign-in/demo": { ThrottlingRateLimit: 5, ThrottlingBurstLimit: 10 },
      },
    });
  });

  it("answers exactly the paths the CDN sends to it", () => {
    const routes = Object.values(main.findResources("AWS::ApiGatewayV2::Route"))
      .map((route) => route.Properties.RouteKey as string)
      .sort();

    expect(routes).toEqual([
      "ANY /api/{proxy+}",
      "ANY /graphql",
      "ANY /health",
      "ANY /public/{proxy+}",
      "ANY /sync/{proxy+}",
      "POST /api/auth/sign-in/demo",
      "POST /api/auth/sign-in/email",
      "POST /api/auth/sign-up/email",
    ]);
  });
});

describe("the CDN", () => {
  const { origins, fallback, behaviors } = distribution(main);
  const byPath = (path: string) => behaviors.find((behavior) => behavior.PathPattern === path)!;

  it("never caches what the API answers and tells it who is calling", () => {
    for (const path of ["/api/*", "/graphql", "/sync/*", "/public/*", "/health"]) {
      const behavior = byPath(path);
      expect(behavior.CachePolicyId, path).toBe(NO_CACHE);
      expect(behavior.ViewerProtocolPolicy, path).toBe("https-only");
      expect(behavior.FunctionAssociations, path).toHaveLength(1);
    }
  });

  it("proves itself to the servers with a secret header", () => {
    const server = origins.find((origin) => origin.Id === byPath("/graphql").TargetOriginId)!;

    expect(server.OriginCustomHeaders).toEqual([
      { HeaderName: "x-origin-secret", HeaderValue: expect.anything() },
    ]);
  });

  it("serves the phone app from a private bucket, cross-origin isolated", () => {
    expect(byPath("/app/*").TargetOriginId).toBe(byPath("/app").TargetOriginId);
    expect(byPath("/app/*").ResponseHeadersPolicyId).toBeDefined();
    main.hasResourceProperties("AWS::S3::Bucket", {
      PublicAccessBlockConfiguration: {
        BlockPublicAcls: true,
        BlockPublicPolicy: true,
        IgnorePublicAcls: true,
        RestrictPublicBuckets: true,
      },
    });
    main.hasResourceProperties("AWS::CloudFront::ResponseHeadersPolicy", {
      ResponseHeadersPolicyConfig: {
        CustomHeadersConfig: {
          Items: Match.arrayWith([
            Match.objectLike({ Header: "Cross-Origin-Opener-Policy", Value: "same-origin" }),
            Match.objectLike({ Header: "Cross-Origin-Embedder-Policy", Value: "credentialless" }),
          ]),
        },
      },
    });
  });

  it("sends the bare domain to the phone app while there is no dashboard", () => {
    expect(fallback.FunctionAssociations).toHaveLength(1);
    main.resourceCountIs("AWS::CloudFront::Function", 3);
  });

  it("gives every other path to the dashboard once it is deployed", () => {
    const withWeb = synth({ web: true }).main;
    const edge = distribution(withWeb);

    // One function still runs there: it tells the dashboard the host the visitor asked for.
    expect(edge.fallback.FunctionAssociations).toHaveLength(1);
    withWeb.hasResourceProperties("AWS::CloudFront::Function", {
      FunctionConfig: Match.objectLike({ Comment: "Tells the dashboard its public host" }),
    });
    expect(edge.fallback.CachePolicyId).toBe(NO_CACHE);
    expect(edge.behaviors.map((behavior) => behavior.PathPattern)).toContain("/_next/static/*");
    withWeb.hasResourceProperties("AWS::ApiGatewayV2::Route", { RouteKey: "$default" });
  });

  it("takes the dashboard's build files from the bucket, and from the server when one is missing", () => {
    const edge = distribution(synth({ web: true }).main);
    const target = (path: string) =>
      edge.behaviors.find((behavior) => behavior.PathPattern === path)!.TargetOriginId;
    // The same place gets another id inside a group, so places are compared by their address.
    const address = (id: string) => edge.origins.find(({ Id }) => Id === id)!.DomainName;
    const group = edge.groups.find(({ Id }) => Id === target("/_next/static/*"))!;

    expect(group.Members.Items.map(({ OriginId }) => address(OriginId))).toEqual([
      address(target("/app/*")),
      address(edge.fallback.TargetOriginId),
    ]);
    expect(group.FailoverCriteria.StatusCodes.Items).toEqual([403, 404]);
  });

  it("tells the dashboard where the phone app is, for the frame on its landing page", () => {
    synth({ web: true }).main.hasResourceProperties("AWS::Lambda::Function", {
      Environment: { Variables: Match.objectLike({ PHONE_APP_PATH: "/app/" }) },
    });
  });
});

describe("the fault alarms", () => {
  const alarms = (template: Template) =>
    Object.values(template.findResources("AWS::CloudWatch::Alarm")).map(
      (alarm) =>
        alarm.Properties as { MetricName: string; Namespace: string; AlarmActions: unknown[] },
    );

  it("write to the given address about the servers, the gateway and the database", () => {
    main.hasResourceProperties("AWS::SNS::Subscription", {
      Protocol: "email",
      Endpoint: "alerts@example.com",
    });
    expect(
      alarms(main)
        .map((alarm) => `${alarm.Namespace} ${alarm.MetricName}`)
        .sort(),
    ).toEqual([
      "AWS/ApiGateway 5xx",
      "AWS/Lambda Errors",
      "AWS/Lambda Throttles",
      "AWS/RDS DatabaseConnections",
      "AWS/RDS FreeStorageSpace",
    ]);
    for (const alarm of alarms(main)) expect(alarm.AlarmActions).toHaveLength(1);
  });

  it("may publish to their topic, and nothing else may", () => {
    const [policy] = Object.values(main.findResources("AWS::SNS::TopicPolicy"));
    const allowed = (
      policy!.Properties.PolicyDocument.Statement as Record<string, unknown>[]
    ).filter((statement) => statement.Effect === "Allow");

    // A topic that requires TLS has its own policy, and that one starts without any permission.
    expect(allowed).toHaveLength(1);
    expect(allowed[0]).toMatchObject({
      Action: "sns:Publish",
      Principal: { Service: "cloudwatch.amazonaws.com" },
    });
    expect(JSON.stringify(allowed[0]!.Condition)).toContain(
      ":cloudwatch:eu-central-1:111111111111:alarm:*",
    );
  });

  it("are left out, with their topic, when there is nobody to write to", () => {
    const silent = synth().main;

    silent.resourceCountIs("AWS::CloudWatch::Alarm", 0);
    silent.resourceCountIs("AWS::SNS::Topic", 0);
  });

  it("leave their address in the stack, so the next deployment can repeat it", () => {
    main.hasOutput("AlertEmail", { Value: "alerts@example.com" });
    expect(synth().main.findOutputs("AlertEmail")).toEqual({});
  });

  it("skip the database when it is not part of the stack", () => {
    const external = synth({ alertEmail: "alerts@example.com", externalDatabaseSecret: "db" }).main;

    expect(alarms(external).some((alarm) => alarm.Namespace === "AWS/RDS")).toBe(false);
  });

  it("watch the dashboard too once it is deployed", () => {
    const withWeb = synth({ alertEmail: "alerts@example.com", web: true }).main;

    expect(alarms(withWeb).filter((alarm) => alarm.Namespace === "AWS/Lambda")).toHaveLength(4);
  });
});

describe("the budget alarm", () => {
  it("watches spending before credits and writes to the given address", () => {
    main.hasResourceProperties("AWS::Budgets::Budget", {
      Budget: {
        BudgetLimit: { Amount: 25, Unit: "USD" },
        CostTypes: { IncludeCredit: false },
        TimeUnit: "MONTHLY",
      },
      NotificationsWithSubscribers: Match.arrayWith([
        Match.objectLike({
          Subscribers: [{ SubscriptionType: "EMAIL", Address: "alerts@example.com" }],
        }),
      ]),
    });
  });

  it("is left out when nobody asked to be told", () => {
    synth().main.resourceCountIs("AWS::Budgets::Budget", 0);
  });
});

type Statement = { Action: string | string[]; Resource: unknown };
/** What the role with this word in its description may do, as a sorted list of actions. */
function allowed(template: Template, describedAs: string) {
  const roles = template.findResources("AWS::IAM::Role");
  const [roleId] = Object.keys(roles).filter((id) =>
    String(roles[id]!.Properties.Description).includes(describedAs),
  );
  const policies = Object.values(template.findResources("AWS::IAM::Policy")).filter((policy) =>
    JSON.stringify(policy.Properties.Roles).includes(roleId!),
  );
  const statements = policies.flatMap(
    (policy) => policy.Properties.PolicyDocument.Statement as Statement[],
  );
  return { statements, actions: statements.flatMap((statement) => statement.Action).sort() };
}
const trusts = (subject: string) => ({
  AssumeRolePolicyDocument: {
    Statement: [
      Match.objectLike({
        Action: "sts:AssumeRoleWithWebIdentity",
        Condition: {
          StringEquals: {
            "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
            "token.actions.githubusercontent.com:sub": subject,
          },
        },
      }),
    ],
  },
});

describe("the deploy role", () => {
  it("can be taken only by the deploy workflow as it is on main, in the production environment", () => {
    // A copy of the workflow on another branch ends in another ref, so it is another subject.
    ci.hasResourceProperties("AWS::IAM::Role", {
      Description: Match.stringLikeRegexp("deploy job"),
      ...trusts(
        "repo:octo/griplog:environment:production:job_workflow_ref:" +
          "octo/griplog/.github/workflows/deploy.yml@refs/heads/main",
      ),
    });
  });

  it("is allowed to deploy, publish the app's folder and read the seed token, nothing more", () => {
    expect(allowed(ci, "deploy job").actions).toEqual([
      "cloudformation:DescribeStacks",
      "cloudfront:CreateInvalidation",
      "s3:DeleteObject",
      "s3:GetObject",
      "s3:ListBucket",
      "s3:PutObject",
      "secretsmanager:DescribeSecret",
      "secretsmanager:GetSecretValue",
      "sts:AssumeRole",
    ]);
    ci.resourceCountIs("AWS::IAM::ManagedPolicy", 0);
    const writes = allowed(ci, "deploy job").statements.find(({ Action }) =>
      [Action].flat().includes("s3:PutObject"),
    );
    expect(JSON.stringify(writes)).toMatch(/"\/app\/\*".*"\/_next\/static\/\*"/);
  });
});

describe("the role that refreshes the demo data", () => {
  it("can be taken only by the nightly workflow as it is on main", () => {
    ci.hasResourceProperties("AWS::IAM::Role", {
      Description: Match.stringLikeRegexp("demo data"),
      ...trusts(
        "repo:octo/griplog:ref:refs/heads/main:job_workflow_ref:" +
          "octo/griplog/.github/workflows/demo-data.yml@refs/heads/main",
      ),
    });
  });

  it("is a different subject from the deploy role, so neither job can take the other's role", () => {
    const subjects = Object.values(ci.findResources("AWS::IAM::Role")).map(
      (role) =>
        role.Properties.AssumeRolePolicyDocument.Statement[0].Condition.StringEquals[
          "token.actions.githubusercontent.com:sub"
        ] as string,
    );

    expect(new Set(subjects).size).toBe(2);
  });

  it("finds the deployment and reads the seed token, and can change nothing", () => {
    const { actions, statements } = allowed(ci, "demo data");

    expect(actions).toEqual([
      "cloudformation:DescribeStacks",
      "secretsmanager:DescribeSecret",
      "secretsmanager:GetSecretValue",
    ]);
    // One stack and one secret, never "*".
    expect(JSON.stringify(statements)).toContain(":stack/GripLog/*");
    expect(statements.every((statement) => statement.Resource !== "*")).toBe(true);
  });
});
