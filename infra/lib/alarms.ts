import { ArnFormat, Duration, Stack } from "aws-cdk-lib";
import type * as apigwv2 from "aws-cdk-lib/aws-apigatewayv2";
import * as cloudwatch from "aws-cdk-lib/aws-cloudwatch";
import { SnsAction } from "aws-cdk-lib/aws-cloudwatch-actions";
import * as iam from "aws-cdk-lib/aws-iam";
import type * as lambda from "aws-cdk-lib/aws-lambda";
import type * as rds from "aws-cdk-lib/aws-rds";
import * as sns from "aws-cdk-lib/aws-sns";
import { EmailSubscription } from "aws-cdk-lib/aws-sns-subscriptions";
import { Construct } from "constructs";

const GIBIBYTE = 1024 ** 3;
const IN_FIVE_MINUTES = { period: Duration.minutes(5), statistic: "Sum" };

export interface AlarmsProps {
  /** Where the alarms write. */
  email: string;
  /** The server functions, by the name the alarm's text uses. */
  servers: Record<string, lambda.IFunction>;
  httpApi: apigwv2.HttpApi;
  /** Left out when the database is not part of the stack. */
  database?: rds.IDatabaseInstance;
}

type Rule = {
  threshold: number;
  alarmDescription: string;
  comparisonOperator?: cloudwatch.ComparisonOperator;
};

/** Faults nobody is looking at, turned into an e-mail. */
export class Alarms extends Construct {
  constructor(scope: Construct, id: string, props: AlarmsProps) {
    super(scope, id);

    const topic = new sns.Topic(this, "Topic", { displayName: "GripLog alarms", enforceSSL: true });
    topic.addSubscription(new EmailSubscription(props.email));
    // TLS-only gives the topic a policy of its own, and that one lets nobody publish until told to.
    topic.addToResourcePolicy(
      new iam.PolicyStatement({
        sid: "AlarmsOfThisAccountPublish",
        principals: [new iam.ServicePrincipal("cloudwatch.amazonaws.com")],
        actions: ["sns:Publish"],
        resources: [topic.topicArn],
        conditions: {
          ArnLike: {
            "aws:SourceArn": Stack.of(this).formatArn({
              service: "cloudwatch",
              resource: "alarm",
              resourceName: "*",
              arnFormat: ArnFormat.COLON_RESOURCE_NAME,
            }),
          },
        },
      }),
    );
    const watch = (name: string, metric: cloudwatch.Metric, rule: Rule) =>
      metric
        .createAlarm(this, name, {
          evaluationPeriods: 1,
          comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
          // No traffic is no data, and no data is not a fault.
          treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
          ...rule,
        })
        .addAlarmAction(new SnsAction(topic));

    for (const [name, server] of Object.entries(props.servers)) {
      watch(`${name}Errors`, server.metricErrors(IN_FIVE_MINUTES), {
        threshold: 3,
        alarmDescription: `The ${name} server crashed or timed out three times in five minutes`,
      });
      // A new AWS account runs ten functions at once in total, so this is the first limit a spike hits.
      watch(`${name}Throttles`, server.metricThrottles(IN_FIVE_MINUTES), {
        threshold: 1,
        alarmDescription: `AWS refused to start another copy of the ${name} server`,
      });
    }

    watch("GatewayErrors", props.httpApi.metricServerError(IN_FIVE_MINUTES), {
      threshold: 5,
      alarmDescription: "Five requests in five minutes ended in a server error",
    });

    if (props.database) {
      const lowest = { period: Duration.minutes(5), statistic: "Minimum" };
      watch("DatabaseStorage", props.database.metricFreeStorageSpace(lowest), {
        threshold: 2 * GIBIBYTE,
        comparisonOperator: cloudwatch.ComparisonOperator.LESS_THAN_THRESHOLD,
        alarmDescription: "The database has less than 2 GB of disk left",
      });
      const highest = { period: Duration.minutes(5), statistic: "Maximum" };
      watch("DatabaseConnections", props.database.metricDatabaseConnections(highest), {
        threshold: 60,
        alarmDescription: "The database is close to the number of connections it can hold",
      });
    }
  }
}
