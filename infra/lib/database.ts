import { Duration, RemovalPolicy } from "aws-cdk-lib";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as rds from "aws-cdk-lib/aws-rds";
import * as secretsmanager from "aws-cdk-lib/aws-secretsmanager";
import { Construct } from "constructs";

const NAME = "griplog";

/** Postgres in a network with no route to the internet, plus the group that may connect to it. */
export class Database extends Construct {
  readonly vpc: ec2.Vpc;
  /** Give this group to whatever needs the database. */
  readonly clients: ec2.SecurityGroup;
  /** Connection string. The password inside is resolved by CloudFormation at deploy time. */
  readonly url: string;
  readonly instance: rds.DatabaseInstance;

  constructor(scope: Construct, id: string, props: { availabilityZones: string[] }) {
    super(scope, id);

    // Isolated subnets only: no NAT gateway to pay for, and nothing in here can call out.
    this.vpc = new ec2.Vpc(this, "Vpc", {
      ipAddresses: ec2.IpAddresses.cidr("10.20.0.0/16"),
      availabilityZones: props.availabilityZones,
      natGateways: 0,
      subnetConfiguration: [
        { name: "isolated", subnetType: ec2.SubnetType.PRIVATE_ISOLATED, cidrMask: 24 },
      ],
    });

    const credentials = new secretsmanager.Secret(this, "Credentials", {
      description: "GripLog database user",
      generateSecretString: {
        secretStringTemplate: JSON.stringify({ username: NAME }),
        generateStringKey: "password",
        // Letters and digits only: the password goes into a connection URL as it is.
        excludePunctuation: true,
        passwordLength: 32,
      },
    });

    this.clients = new ec2.SecurityGroup(this, "Clients", {
      vpc: this.vpc,
      description: "May connect to the GripLog database",
      allowAllOutbound: false,
    });

    const instance = (this.instance = new rds.DatabaseInstance(this, "Instance", {
      engine: rds.DatabaseInstanceEngine.postgres({ version: rds.PostgresEngineVersion.VER_17 }),
      instanceType: ec2.InstanceType.of(ec2.InstanceClass.T4G, ec2.InstanceSize.MICRO),
      vpc: this.vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_ISOLATED },
      credentials: rds.Credentials.fromSecret(credentials),
      databaseName: NAME,
      allocatedStorage: 20,
      storageType: rds.StorageType.GP3,
      storageEncrypted: true,
      multiAz: false,
      publiclyAccessible: false,
      // One day is the most an AWS free plan account may keep; a longer period fails the deployment.
      backupRetention: Duration.days(1),
      autoMinorVersionUpgrade: true,
      // Deleting the stack leaves a final snapshot instead of taking the data with it.
      removalPolicy: RemovalPolicy.SNAPSHOT,
    }));
    instance.connections.allowDefaultPortFrom(this.clients, "API to Postgres");

    // The API cannot reach Secrets Manager from an isolated subnet, so it gets the whole URL.
    const password = credentials.secretValueFromJson("password").unsafeUnwrap();
    this.url = `postgres://${NAME}:${password}@${instance.dbInstanceEndpointAddress}:${instance.dbInstanceEndpointPort}/${NAME}?sslmode=require`;
  }
}
