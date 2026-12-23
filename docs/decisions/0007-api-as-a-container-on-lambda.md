# 7. The API runs as a container on Lambda

Recorded 2026-12-23. Status: in use.

## Situation

The demo gets a handful of visits a day and should cost close to nothing while idle. The API is an ordinary Node server (Hono), and I did not want a second version of it written for one cloud.

## Options

- A container that is always on, behind a load balancer (ECS on Fargate). The load balancer alone costs about as much as the database, before the first request.
- A small virtual machine. Cheap, but then patching, restarts and TLS are mine.
- Lambda with handlers written for it. Cheap, but the server would exist twice.
- Lambda running the same container image, with the [Lambda Web Adapter](https://github.com/awslabs/aws-lambda-web-adapter) turning invocations into HTTP requests on localhost.

## Decision

The last one. `apps/api/Dockerfile` builds one image. `docker compose up` runs it on a laptop, CI boots it against Postgres, and Lambda runs it in production. The server contains no Lambda code.

The price of "no Lambda code" is that nothing in the code base would notice if the image stopped working on Lambda. So CI also starts the image under the Lambda runtime emulator, with the filesystem read-only as it is there, and sends it API Gateway events: a cold start, a sign-up, a read with the new session (`infra/scripts/lambda-check.mjs`).

## What it costs

- Cold starts. The first request after a quiet period waits for the container and for the migration check.
- Each running copy has its own memory, so anything counted in memory is counted per copy. See record 8.
- Each copy opens its own database connections. The pool is capped at 2 per copy, which fits a `db.t4g.micro` for the traffic a demo gets. A busy service would put RDS Proxy in between.
- Migrations run when a copy starts. Several copies starting at once queue on a Postgres advisory lock instead of racing; a test starts three at the same time.
- The API sits in a private network with no route out, which saves the price of a NAT gateway. It also means the API cannot call any outside service. Anything that must, such as error reporting or a language model, belongs in the web server, which runs outside that network.
- API Gateway cuts a request off at 30 seconds.
