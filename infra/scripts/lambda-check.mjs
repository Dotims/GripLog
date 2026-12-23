// Runs the two server images the way AWS Lambda runs them, without AWS: under the Lambda runtime
// emulator, on a read-only filesystem, answering the events API Gateway sends. Proves each image,
// the web adapter in it and the server agree before anything is deployed.
// Usage: docker compose up --build --detach --wait && node infra/scripts/lambda-check.mjs
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const EMULATOR =
  "https://github.com/aws/aws-lambda-runtime-interface-emulator/releases/download/v1.38/aws-lambda-rie-x86_64";
const EMULATOR_SHA256 = "5ccd1df155e92aa3eb055e60fba492afdebf424626a7983b13a39aa5c2b71616";
const DATABASE = "griplog_lambda_check";
const API = { name: "griplog-lambda-check-api", image: "griplog-api:local", port: 9000 };
// Not 9001: inside the sandbox that port is the Lambda runtime API.
const WEB = { name: "griplog-lambda-check-web", image: "griplog-web:local", port: 9002 };

const docker = (...args) => execFileSync("docker", args, { encoding: "utf8" }).trim();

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

/** A database of its own, so the check leaves no account behind in the one you develop on. */
function sql(network, statement) {
  docker(
    ...["run", "--rm", "--network", network, "postgres:17-alpine"],
    ...["psql", "--quiet", "postgres://griplog:griplog@postgres:5432/griplog", "--command"],
    statement,
  );
}

/** Starts an image with the emulator as its entry point, the way Lambda starts it. */
function start({ name, image, port }, network, emulatorFolder, environment, command) {
  docker(
    ...["run", "--detach", "--name", name, "--network", network],
    // Lambda's filesystem is read-only apart from /tmp.
    ...["--read-only", "--tmpfs", "/tmp"],
    ...["--volume", `${emulatorFolder}:/emulator:ro`, "--entrypoint", "/emulator/aws-lambda-rie"],
    ...["--publish", `127.0.0.1:${port}:${port}`],
    ...Object.entries(environment).flatMap(([key, value]) => ["--env", `${key}=${value}`]),
    image,
    // The emulator's own port moves aside: the server listens on 8080, as it does on Lambda.
    ...["--runtime-interface-emulator-address", `0.0.0.0:${port}`],
    ...command,
  );
}

/** The container is up before the emulator in it listens, and a call in between is reset. */
async function listening({ name, port }) {
  const deadline = Date.now() + 20_000;
  for (;;) {
    try {
      // Any answer will do, and this path starts nothing.
      await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(2_000) });
      return;
    } catch (error) {
      if (Date.now() > deadline) throw new Error(`${name} never listened`, { cause: error });
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
}

/** Both streams: the emulator writes its own lines to the second one. */
function logs({ name }) {
  const { stdout, stderr } = spawnSync("docker", ["logs", name], { encoding: "utf8" });
  return `${stdout}${stderr}`;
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

async function invoke({ port }, method, path, options) {
  const response = await fetch(
    `http://127.0.0.1:${port}/2015-03-31/functions/function/invocations`,
    {
      method: "POST",
      body: JSON.stringify(gatewayEvent(method, path, options)),
      // The first call waits for the cold start: the server boots, the API checks its migrations.
      signal: AbortSignal.timeout(90_000),
    },
  );
  const result = await response.json();
  const text = result.isBase64Encoded
    ? Buffer.from(result.body ?? "", "base64").toString("utf8")
    : (result.body ?? "");
  const json = () => JSON.parse(text);
  return { status: result.statusCode, headers: result.headers ?? {}, text, json };
}

function expect(what, condition, detail) {
  if (!condition) throw new Error(`${what}: ${JSON.stringify(detail).slice(0, 600)}`);
  console.log(`ok  ${what}`);
}

const stayedInTmp = (target) => !/EROFS|read-only file system/i.test(logs(target));

const work = mkdtempSync(join(tmpdir(), "lambda-check-"));
const network = composeNetwork();
try {
  const emulator = Buffer.from(await (await fetch(EMULATOR)).arrayBuffer());
  const sha256 = createHash("sha256").update(emulator).digest("hex");
  if (sha256 !== EMULATOR_SHA256) throw new Error(`The emulator's checksum is ${sha256}`);
  writeFileSync(join(work, "aws-lambda-rie"), emulator, { mode: 0o755 });
  // The containers' user is not this user and has to read the folder.
  chmodSync(work, 0o755);

  sql(network, `drop database if exists ${DATABASE} with (force)`);
  sql(network, `create database ${DATABASE}`);
  start(
    API,
    network,
    work,
    {
      DATABASE_URL: `postgres://griplog:griplog@postgres:5432/${DATABASE}`,
      BETTER_AUTH_SECRET: "local-only-secret-change-me-0123456789",
      BETTER_AUTH_URL: "https://demo.example",
      AWS_LWA_ENABLE_COMPRESSION: "true",
    },
    ["node", "--enable-source-maps", "dist/index.mjs"],
  );
  await listening(API);

  const health = await invoke(API, "GET", "/health");
  expect("API: the cold start ends in a healthy answer", health.status === 200, health);

  const email = `lambda-check-${Date.now()}@example.com`;
  const signUp = await invoke(API, "POST", "/api/auth/sign-up/email", {
    body: { email, password: "lambda-check-password", name: "Lambda Check" },
  });
  const token = signUp.headers["set-auth-token"];
  expect(
    "API: an account is created through a gateway event",
    signUp.status === 200 && token,
    signUp,
  );

  const pull = await invoke(API, "GET", "/sync/pull", {
    headers: { authorization: `Bearer ${token}` },
  });
  expect(
    "API: its session reads through the next event",
    pull.status === 200 && pull.json().hasMore === false,
    pull,
  );
  expect("API: nothing tried to write outside /tmp", stayedInTmp(API), logs(API).slice(-400));

  // The dashboard renders on the server and asks the API of the compose stack.
  start(
    WEB,
    network,
    work,
    {
      API_URL: process.env.LAMBDA_CHECK_API_URL ?? "http://api:8080",
      SITE_URL: "https://demo.example",
      PHONE_APP_PATH: "/app/",
      AWS_LWA_ENABLE_COMPRESSION: "true",
    },
    ["node", "apps/web/server.js"],
  );
  await listening(WEB);

  const login = await invoke(WEB, "GET", "/login");
  expect(
    "web: the cold start ends in a rendered page",
    login.status === 200 && login.text.includes("Sign in"),
    login,
  );

  // Signed out, the root is rewritten to the landing page inside the server, whatever host it is called by.
  const landing = await invoke(WEB, "GET", "/");
  expect(
    "web: the root is the landing page, isolated for the phone app in its frame",
    landing.status === 200 &&
      landing.text.includes("Open the dashboard demo") &&
      landing.headers["cross-origin-opener-policy"] === "same-origin" &&
      landing.headers["cross-origin-embedder-policy"] === "credentialless",
    { status: landing.status, headers: landing.headers, text: landing.text.slice(0, 200) },
  );

  const missing = await invoke(WEB, "GET", "/u/nobody-by-this-name");
  expect(
    "web: a public page asks the API and answers 404 for nobody",
    missing.status === 404,
    missing,
  );
  expect("web: nothing tried to write outside /tmp", stayedInTmp(WEB), logs(WEB).slice(-400));
} catch (error) {
  for (const target of [API, WEB]) {
    console.error(`--- ${target.name}\n${logs(target).split("\n").slice(-40).join("\n")}`);
  }
  throw error;
} finally {
  for (const target of [API, WEB]) spawnSync("docker", ["rm", "--force", target.name]);
  sql(network, `drop database if exists ${DATABASE} with (force)`);
  rmSync(work, { recursive: true, force: true });
}
