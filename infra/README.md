# Deploying GripLog to AWS

Everything the hosted demo runs on is described in this folder as code ([AWS CDK](https://docs.aws.amazon.com/cdk/v2/guide/home.html), TypeScript). One command creates it in an empty AWS account, and after that GitHub Actions deploys every push to `main`.

```mermaid
flowchart LR
  visitor([Browser]) --> cdn[CloudFront]
  cdn -- "/app/*" --> bucket[(S3: browser builds)]
  cdn -- "/_next/static/*" --> bucket
  cdn -- "/api/* /graphql /sync/* /public/*" --> gateway[HTTP API]
  cdn -- "everything else" --> gateway
  gateway --> api[Lambda: API container]
  gateway --> web[Lambda: web dashboard container]
  api --> db[(RDS Postgres 17)]
  web -. server-side calls .-> cdn
```

## What it creates

| Part                     | Service                                | Notes                                                                                                                                                                                                                                                                    |
| ------------------------ | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| API                      | Lambda, from `apps/api/Dockerfile`     | The same image `docker compose up` runs. The [Lambda Web Adapter](https://github.com/awslabs/aws-lambda-web-adapter) passes requests to the Hono server, so the server has no Lambda-specific code.                                                                      |
| Web app                  | Lambda, from `apps/web/Dockerfile`     | The Next.js server in its standalone form, behind the same adapter. It renders pages and calls the API through CloudFront, like a browser would. Its hashed build files (`/_next/static/*`) come from the S3 bucket, or from the server if the bucket does not have one. |
| Database                 | RDS Postgres 17, `db.t4g.micro`, 20 GB | In a private network with no route to the internet. Encrypted, 1 day of backups, a final snapshot if the stack is deleted.                                                                                                                                               |
| Phone app in the browser | S3 + CloudFront                        | The Expo web build under `/app/`. The bucket is private; only CloudFront reads it.                                                                                                                                                                                       |
| Front door               | CloudFront + API Gateway (HTTP API)    | One domain for everything, so the browser never makes a cross-site request.                                                                                                                                                                                              |
| Secrets                  | Secrets Manager                        | The auth secret, the database password, the header that proves a request came through CloudFront, and the token of the demo seeder. All generated; none is ever in the repository or in GitHub.                                                                          |
| Fault alarms             | CloudWatch + SNS                       | Optional. An email when a server crashes or times out repeatedly, when AWS refuses to start another copy, when the gateway answers with server errors, and when the database runs low on disk or connections.                                                            |
| Budget alarm             | AWS Budgets                            | Optional. An email when 80% of a monthly amount is spent, and when the month is forecast to go over it. Counted before credits, so free credits cannot hide a runaway cost.                                                                                              |
| Deploy access            | IAM roles for GitHub OIDC              | No AWS keys are stored in GitHub. See [Access from GitHub](#access-from-github).                                                                                                                                                                                         |

### What protects it

- The API refuses requests that did not come through CloudFront: CloudFront adds a secret header and the API checks it. The web app serves the same public pages either way, and its own calls to the API go through CloudFront.
- API Gateway throttles the whole API to 25 requests a second, and sign-in and sign-up to 5.
- The API has its own limits per address and per account, and Better Auth counts sign-in attempts in the database, so the count holds across every running copy.
- The demo account is read-only on the server. Only the seeder, which holds a token from Secrets Manager, can write to it.
- The database accepts connections from the API's security group and from nothing else.

### What it costs

Roughly 18 to 20 USD a month before any free credits, almost all of it the database (about 16 USD for the instance and its disk). Lambda, API Gateway, CloudFront and S3 stay within their free allowances at demo traffic. To pay nothing for the database, keep it somewhere else: see [A database kept elsewhere](#a-database-kept-elsewhere).

## First deployment

You need an AWS account, the [AWS CLI](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html) signed in to it, Docker running and Node 22 or newer.

```bash
npm ci                 # in the repository root
cd infra && npm ci

# Once per account and region: the bucket and roles CDK itself deploys through.
npx cdk bootstrap

# Everything: both stacks, the dashboard's build files, the phone app's browser build, the demo data.
npm run deploy:all -- -c alertEmail=you@example.com
```

It prints the address of the deployment and two role ARNs. The first run takes about 15 minutes, most of it the database.

With `alertEmail`, SNS sends that address a confirmation link, and the fault alarms reach it only after the link is followed. To see an alarm arrive without breaking anything:

```bash
aws cloudwatch set-alarm-state --state-value ALARM --state-reason "delivery test" \
  --alarm-name "$(aws cloudwatch describe-alarms --alarm-name-prefix GripLog-Alarms --query 'MetricAlarms[0].AlarmName' --output text)"
```

Then let GitHub Actions take over. In the repository:

```bash
# GitHub names the workflow file and its branch in the identity it presents to AWS.
# The roles trust exactly that, so without this step AWS refuses both jobs.
gh api -X PUT repos/{owner}/{repo}/actions/oidc/customization/sub -F use_default=false \
  -f "include_claim_keys[]=repo" -f "include_claim_keys[]=context" \
  -f "include_claim_keys[]=job_workflow_ref"

gh variable set AWS_DEPLOY_ROLE_ARN --body "<Deploy role>"
gh variable set AWS_SEED_ROLE_ARN --body "<Seed role>"

# The deploy job runs in an environment that only the main branch may use.
gh api -X PUT repos/{owner}/{repo}/environments/production \
  -F "deployment_branch_policy[protected_branches]=false" \
  -F "deployment_branch_policy[custom_branch_policies]=true"
gh api -X POST repos/{owner}/{repo}/environments/production/deployment-branch-policies \
  -f name=main -f type=branch
```

From then on:

- a push to `main` that passes CI is deployed by `.github/workflows/deploy.yml`;
- `.github/workflows/demo-data.yml` puts the demo accounts back to their starting state every night.

Until the two variables are set, both workflows skip themselves, so a fork is never red because it has no AWS account.

## A new AWS account on the free plan

The first deployment into a new account can run into these:

- An account on the free plan may keep at most 1 day of automated RDS backups. With more, RDS refuses to create the database ("The specified backup retention period exceeds the maximum available to free tier customers") and the whole stack rolls back. AWS does not document this limit, so `lib/database.ts` keeps 1 day.
- A brand new account cannot create a CloudFront distribution until AWS has verified it. The deployment fails with "Your account must be verified before you can add new CloudFront resources" (HTTP 403). Open a support case under Account and billing, Account Activation, Account Verification. In our case AWS lifted the block about 3 hours later, and nothing else was needed.
- A new account may run only 10 Lambdas at a time, while the usual limit is 1000. The landing page asks for 14 script files at once, so when the web server answered them, a first visit got some back as 503 and the page appeared without styles. That is why the dashboard's files come from the bucket. `scripts/publish-web.sh <bucket>` uploads them after `cdk deploy`, both in the Deploy workflow and in `deploy:all`. It deletes no old files, so tabs opened before a deployment keep working.
- A failed first deployment leaves the `GripLog` stack in `ROLLBACK_COMPLETE`. Delete it and wait for the deletion before you deploy again:

```bash
aws cloudformation delete-stack --stack-name GripLog
aws cloudformation wait stack-delete-complete --stack-name GripLog
```

## Options

Passed as CDK context, for example `npx cdk deploy GripLog -c web=false`.

| Option              | Default          | Meaning                                                                                                                          |
| ------------------- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `alertEmail`        | none             | Where the budget and fault alarms write. Without it there are none. Give it once from a laptop; deployments from GitHub keep it. |
| `monthlyBudgetUsd`  | `25`             | The amount the alarm watches.                                                                                                    |
| `region`            | `eu-central-1`   | Where everything lives.                                                                                                          |
| `web`               | `true`           | `false` leaves the web app out; the bare domain then redirects to the phone app.                                                 |
| `databaseUrlSecret` | none             | Name of a Secrets Manager secret holding a Postgres URL. See below.                                                              |
| `maxApiInstances`   | none             | Upper limit on copies of the API running at once.                                                                                |
| `repository`        | `Dotims/GripLog` | The GitHub repository allowed to deploy. Change it in a fork.                                                                    |
| `environment`       | `production`     | The GitHub environment whose job may take the deploy role.                                                                       |

### A database kept elsewhere

With `-c databaseUrlSecret=<name>` the stack creates no database and no private network. The API reads its connection string from that secret and reaches the database over the internet, so the URL should require TLS (`?sslmode=require`).

```bash
aws secretsmanager create-secret --name griplog/database-url \
  --secret-string "postgres://user:password@host/db?sslmode=require"
npx cdk deploy GripLog -c databaseUrlSecret=griplog/database-url
```

## Access from GitHub

GitHub signs a short-lived token for each job, and AWS trades it for credentials that last an hour. Two roles exist, and each trusts one job only:

| Role   | Who can take it                                                                            | What it can do                                                                                                                                                             |
| ------ | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Deploy | The job of `deploy.yml` as that file is on `main`, running in the `production` environment | Step into the roles `cdk bootstrap` made, write to the `app/` and `_next/static/` folders of the bucket, invalidate the CDN, read the seed token, describe the main stack. |
| Seed   | The job of `demo-data.yml` as that file is on `main`                                       | Read the outputs of the stack and the seed token. It cannot change anything in AWS.                                                                                        |

The branch is checked by AWS, not only by GitHub. The identity a job presents includes the workflow file and the branch that file was read from, so a copy of `deploy.yml` edited on another branch, or the real one started by hand from another branch, is a different identity and gets nothing. A pull request or a fork gets nothing either, and the nightly job cannot take the deploy role. Each workflow prints the identity it presents (`This job is: ...`), which is the line to compare with the trust policy when AWS says no.

One thing to know before using this in an account that holds anything else: by default the roles `cdk bootstrap` makes can create any resource, so whoever can push to `main` can change anything in the account. The demo lives in an account of its own for that reason. To narrow it, bootstrap with `--cloudformation-execution-policies` set to a policy of your choice.

## Looking at it

```bash
npm run diff      # what a deploy would change
npm test          # the templates are checked by unit tests, without an AWS account
node scripts/lambda-check.mjs   # both images under the Lambda runtime emulator; needs `docker compose up --build`
aws logs tail /aws/lambda/<function name> --follow
```

Logs are kept for a month. The function names are in the Lambda console, or in `aws lambda list-functions`.

## Removing everything

```bash
npx cdk destroy GripLogCi GripLog
```

The database leaves a final snapshot behind, which costs a few cents a month until you delete it. The bucket is emptied and removed.
