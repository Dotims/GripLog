import { Duration, RemovalPolicy, Stack } from "aws-cdk-lib";
import type * as apigwv2 from "aws-cdk-lib/aws-apigatewayv2";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import * as origins from "aws-cdk-lib/aws-cloudfront-origins";
import * as s3 from "aws-cdk-lib/aws-s3";
import type * as secretsmanager from "aws-cdk-lib/aws-secretsmanager";
import { Construct } from "constructs";
import { join } from "node:path";

const FUNCTIONS = join(import.meta.dirname, "../functions");

/** Paths the API answers. Everything else belongs to the web dashboard. */
export const API_PATHS = ["/api/*", "/graphql", "/sync/*", "/public/*", "/health"];
/** Where the browser build of the phone app lives, in the bucket and in the URL. */
export const APP_PREFIX = "app";
/** Where the dashboard's hashed build files live, in the bucket and in the URL. */
export const WEB_STATIC_PREFIX = "_next/static";
/** Header the API reads the caller's address from; set at the edge, never trusted from the caller. */
export const VIEWER_ADDRESS_HEADER = "x-viewer-address";

export interface EdgeProps {
  httpApi: apigwv2.IHttpApi;
  /** Sent to the origin with every request, so the API can refuse callers that skip the CDN. */
  originSecret: secretsmanager.ISecret;
  /** False while there is no web dashboard: the bare domain then redirects to the phone app. */
  web: boolean;
}

/** The one public address: a CDN in front of the API, the web dashboard and the app's static files. */
export class Edge extends Construct {
  readonly distribution: cloudfront.Distribution;
  readonly bucket: s3.Bucket;
  /** https://… without a trailing slash. */
  readonly url: string;

  constructor(scope: Construct, id: string, props: EdgeProps) {
    super(scope, id);
    const stack = Stack.of(this);

    this.bucket = new s3.Bucket(this, "Static", {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      // Only build output lives here, and every deploy can put it back.
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    const server = new origins.HttpOrigin(
      `${props.httpApi.apiId}.execute-api.${stack.region}.${stack.urlSuffix}`,
      {
        protocolPolicy: cloudfront.OriginProtocolPolicy.HTTPS_ONLY,
        originSslProtocols: [cloudfront.OriginSslPolicy.TLS_V1_2],
        customHeaders: { "x-origin-secret": props.originSecret.secretValue.unsafeUnwrap() },
      },
    );
    const files = origins.S3BucketOrigin.withOriginAccessControl(this.bucket);

    const edgeFunction = (name: string, file: string, comment: string) =>
      new cloudfront.Function(this, name, {
        code: cloudfront.FunctionCode.fromFile({ filePath: join(FUNCTIONS, file) }),
        runtime: cloudfront.FunctionRuntime.JS_2_0,
        comment,
      });
    const onViewerRequest = (fn: cloudfront.Function): cloudfront.FunctionAssociation[] => [
      { function: fn, eventType: cloudfront.FunctionEventType.VIEWER_REQUEST },
    ];

    // Nothing from the servers is cached at the edge: answers depend on who is signed in.
    const dynamic = {
      origin: server,
      cachePolicy: cloudfront.CachePolicy.CACHING_DISABLED,
      originRequestPolicy: cloudfront.OriginRequestPolicy.ALL_VIEWER_EXCEPT_HOST_HEADER,
      allowedMethods: cloudfront.AllowedMethods.ALLOW_ALL,
    } satisfies Partial<cloudfront.BehaviorOptions>;

    const api: cloudfront.BehaviorOptions = {
      ...dynamic,
      viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.HTTPS_ONLY,
      functionAssociations: onViewerRequest(
        edgeFunction("ViewerAddress", "viewer-address.js", "Tells the API who is calling"),
      ),
    };

    // The phone app keeps its database in the browser (SQLite compiled to WebAssembly), which
    // needs SharedArrayBuffer, and browsers hand that out only to cross-origin isolated pages.
    const isolation = new cloudfront.ResponseHeadersPolicy(this, "AppHeaders", {
      comment: "Cross-origin isolation and security headers for the phone app in the browser",
      customHeadersBehavior: {
        customHeaders: [
          { header: "Cross-Origin-Opener-Policy", value: "same-origin", override: true },
          { header: "Cross-Origin-Embedder-Policy", value: "credentialless", override: true },
          { header: "Cross-Origin-Resource-Policy", value: "same-origin", override: true },
        ],
      },
      securityHeadersBehavior: {
        contentTypeOptions: { override: true },
        // The web dashboard shows the app inside a phone frame, so same-origin framing stays allowed.
        frameOptions: { frameOption: cloudfront.HeadersFrameOption.SAMEORIGIN, override: true },
        referrerPolicy: {
          referrerPolicy: cloudfront.HeadersReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN,
          override: true,
        },
        strictTransportSecurity: {
          accessControlMaxAge: Duration.days(365),
          includeSubdomains: true,
          override: true,
        },
      },
    });
    const app: cloudfront.BehaviorOptions = {
      origin: files,
      // Each file says how long it may be kept: hashed bundles for a year, index.html not at all.
      cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
      viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
      responseHeadersPolicy: isolation,
      functionAssociations: onViewerRequest(
        edgeFunction("AppSinglePage", "app-single-page.js", "Deep links into the phone app"),
      ),
    };

    const web: cloudfront.BehaviorOptions = {
      ...dynamic,
      viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
      functionAssociations: onViewerRequest(
        props.web
          ? edgeFunction("SiteHost", "site-host.js", "Tells the dashboard its public host")
          : edgeFunction("ToApp", "to-app.js", "No web dashboard yet"),
      ),
    };

    this.distribution = new cloudfront.Distribution(this, "Distribution", {
      comment: "GripLog: API, web dashboard and the phone app in the browser",
      defaultBehavior: web,
      additionalBehaviors: {
        ...Object.fromEntries(API_PATHS.map((path) => [path, api])),
        [`/${APP_PREFIX}`]: app,
        [`/${APP_PREFIX}/*`]: app,
        ...(props.web
          ? {
              // Hashed build files of the dashboard: the same for everyone, safe to keep. A page
              // asks for more of them at once than a new AWS account may run Lambdas, so they come
              // from the bucket, and from the server only when a file has not been published yet.
              [`/${WEB_STATIC_PREFIX}/*`]: {
                origin: new origins.OriginGroup({
                  primaryOrigin: files,
                  fallbackOrigin: server,
                  // The bucket answers 403 for a file it does not have.
                  fallbackStatusCodes: [403, 404],
                }),
                cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
                viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
              },
            }
          : {}),
      },
      // Europe and North America: the cheapest set of edge locations.
      priceClass: cloudfront.PriceClass.PRICE_CLASS_100,
      httpVersion: cloudfront.HttpVersion.HTTP2_AND_3,
    });
    this.url = `https://${this.distribution.distributionDomainName}`;
  }
}
