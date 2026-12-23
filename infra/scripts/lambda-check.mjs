// Runs the API image the way AWS Lambda runs it, without AWS: under the Lambda runtime emulator,
// on a read-only filesystem, answering the events API Gateway sends. Proves the image, the web
// adapter in it and the server agree before anything is deployed.
// Usage: docker compose up --build --detach --wait && node infra/scripts/lambda-check.mjs
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const IMAGE = process.env.LAMBDA_CHECK_IMAGE ?? "griplog-api:local";
const EMULATOR =
  "https://github.com/aws/aws-lambda-runtime-interface-emulator/releases/download/v1.38/aws-lambda-rie-x86_64";
const EMULATOR_SHA256 = "5ccd1df155e92aa3eb055e60fba492afdebf424626a7983b13a39aa5c2b71616";
const NAME = "griplog-lambda-check";
const PORT = 9000;

const DATABASE = "griplog_lambda_check";

const docker = (...args) => execFileSync("docker", args, { encoding: "utf8" }).trim();
/** Both streams: the emulator writes its own lines to the second one. */
function logs() {
  const { stdout, stderr } = spawnSync("docker", ["logs", NAME], { encoding: "utf8" });
  return `${stdout}${stderr}`;
}
/** A database of its own, so the check leaves no account behind in the one you develop on. */
function sql(network, statement) {
  docker(
    ...["run", "--rm", "--network", network, "postgres:17-alpine"],
    ...[
      "psql",
      "--quiet",
      "postgres://griplog:griplog@postgres:5432/griplog",
      "--command",
      statement,
    ],
  );
}

/** The network of the compose stack, where the database answers as "postgres". */
function composeNetwork() {
  if (process.env.LAMBDA_CHECK_NETWORK) return process.env.LAMBDA_CHECK_NETWORK;
  const postgres = docker("compose", "ps", "--quiet", "postgres");
  if (!postgres) throw new Error("The stack is not running: docker compose up --detach --wait");
  return docker(
    "inspect",
    "--format",
    "{{range $name, $_ := .NetworkSettings.Networks}}{{$name}}{{end}}",
    postgres,
  );
}

/** An API Gateway HTTP API event (payload format 2.0), as Lambda gets it in production. */
function gatewayEvent(method, path, { body, headers = {} } = {}) {
  return {
    version: "2.0",
    routeKey: "$default",
    rawPath: path,
    rawQueryString: "",
    headers: {
      host: "demo.example",
      ...(body && { "content-type": "application/json" }),
      ...headers,
    },
    requestContext: {
      accountId: "111111111111",
      apiId: "local",
      domainName: "demo.example",
      requestId: `check-${Date.now()}`,
      routeKey: "$default",
      stage: "$default",
      timeEpoch: Date.now(),
      http: {
        method,
        path,
        protocol: "HTTP/1.1",
        sourceIp: "203.0.113.9",
        userAgent: "lambda-check",
      },
    },
    body: body ? JSON.stringify(body) : undefined,
    isBase64Encoded: false,
  };
}

async function invoke(method, path, options) {
  const response = await fetch(
    `http://127.0.0.1:${PORT}/2015-03-31/functions/function/invocations`,
    {
      method: "POST",
      body: JSON.stringify(gatewayEvent(method, path, options)),
      // The first call waits for the cold start: the server boots and checks its migrations.
      signal: AbortSignal.timeout(90_000),
    },
  );
  const result = await response.json();
  const text = result.isBase64Encoded
    ? Buffer.from(result.body ?? "", "base64").toString("utf8")
    : (result.body ?? "");
  return {
    status: result.statusCode,
    headers: result.headers ?? {},
    json: text ? JSON.parse(text) : null,
  };
}

function expect(what, condition, detail) {
  if (!condition) throw new Error(`${what}: ${JSON.stringify(detail)}`);
  console.log(`ok  ${what}`);
}

const work = mkdtempSync(join(tmpdir(), "lambda-check-"));
const network = composeNetwork();
try {
  sql(network, `drop database if exists ${DATABASE} with (force)`);
  sql(network, `create database ${DATABASE}`);

  const emulator = Buffer.from(await (await fetch(EMULATOR)).arrayBuffer());
  const sha256 = createHash("sha256").update(emulator).digest("hex");
  if (sha256 !== EMULATOR_SHA256) throw new Error(`The emulator's checksum is ${sha256}`);
  writeFileSync(join(work, "aws-lambda-rie"), emulator, { mode: 0o755 });
  // The container's user is not this user and has to read the folder.
  chmodSync(work, 0o755);

  docker(
    ...["run", "--detach", "--name", NAME, "--network", network],
    // Lambda's filesystem is read-only apart from /tmp.
    ...["--read-only", "--tmpfs", "/tmp"],
    ...["--volume", `${work}:/emulator:ro`, "--entrypoint", "/emulator/aws-lambda-rie"],
    ...["--publish", `127.0.0.1:${PORT}:${PORT}`],
    ...["--env", `DATABASE_URL=postgres://griplog:griplog@postgres:5432/${DATABASE}`],
    ...["--env", "BETTER_AUTH_SECRET=local-only-secret-change-me-0123456789"],
    ...["--env", "BETTER_AUTH_URL=https://demo.example"],
    ...["--env", "AWS_LWA_ENABLE_COMPRESSION=true"],
    IMAGE,
    // The emulator's own port moves aside: the server listens on 8080, as it does on Lambda.
    ...["--runtime-interface-emulator-address", `0.0.0.0:${PORT}`],
    ...["node", "--enable-source-maps", "dist/index.mjs"],
  );

  const health = await invoke("GET", "/health");
  expect(
    "the cold start ends in a healthy answer",
    health.status === 200 && health.json?.ok,
    health,
  );

  const email = `lambda-check-${Date.now()}@example.com`;
  const signUp = await invoke("POST", "/api/auth/sign-up/email", {
    body: { email, password: "lambda-check-password", name: "Lambda Check" },
  });
  const token = signUp.headers["set-auth-token"];
  expect("an account is created through a gateway event", signUp.status === 200 && token, signUp);

  const pull = await invoke("GET", "/sync/pull", { headers: { authorization: `Bearer ${token}` } });
  expect(
    "its session reads through the next event",
    pull.status === 200 && pull.json?.hasMore === false,
    pull,
  );

  const written = logs();
  expect(
    "nothing tried to write outside /tmp",
    !/EROFS|read-only file system/i.test(written),
    written.slice(-400),
  );
} catch (error) {
  console.error(logs().split("\n").slice(-40).join("\n"));
  throw error;
} finally {
  spawnSync("docker", ["rm", "--force", NAME]);
  sql(network, `drop database if exists ${DATABASE} with (force)`);
  rmSync(work, { recursive: true, force: true });
}
