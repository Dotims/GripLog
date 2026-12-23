import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

type Request = { uri: string; headers: Record<string, { value: string }> };
type Reply = { statusCode: number; headers: Record<string, { value: string }> };
type Handler = (event: { request: Request; viewer: { ip: string } }) => Request | Reply;

/** CloudFront Functions are plain scripts with a global handler, so they are loaded as one. */
function load(file: string): Handler {
  const source = readFileSync(join(import.meta.dirname, "../functions", file), "utf8");
  return new Function(`${source}\nreturn handler;`)() as Handler;
}
const event = (uri: string, headers: Request["headers"] = {}) => ({
  request: { uri, headers },
  viewer: { ip: "203.0.113.7" },
});

describe("viewer-address", () => {
  const handler = load("viewer-address.js");

  it("passes on the address CloudFront saw", () => {
    const request = handler(event("/graphql")) as Request;

    expect(request.headers["x-viewer-address"]).toEqual({ value: "203.0.113.7" });
  });

  it("overwrites an address the caller made up", () => {
    const forged = { "x-viewer-address": { value: "10.0.0.1" } };
    const request = handler(event("/api/auth/sign-in/email", forged)) as Request;

    expect(request.headers["x-viewer-address"]).toEqual({ value: "203.0.113.7" });
  });
});

describe("site-host", () => {
  const handler = load("site-host.js");

  it("tells the dashboard the host the visitor asked for", () => {
    const request = handler(event("/settings", { host: { value: "griplog.example" } })) as Request;

    expect(request.headers["x-forwarded-host"]).toEqual({ value: "griplog.example" });
  });

  it("overwrites a host the caller made up", () => {
    const forged = {
      host: { value: "griplog.example" },
      "x-forwarded-host": { value: "evil.example" },
    };
    const request = handler(event("/settings", forged)) as Request;

    expect(request.headers["x-forwarded-host"]).toEqual({ value: "griplog.example" });
  });
});

describe("app-single-page", () => {
  const handler = load("app-single-page.js");
  const uriFor = (uri: string) => (handler(event(uri)) as Request).uri;

  it("serves the page for the app's own routes", () => {
    expect(uriFor("/app/")).toBe("/app/index.html");
    expect(uriFor("/app/workouts/123")).toBe("/app/index.html");
    expect(uriFor("/app/exercises/Barbell_Squat")).toBe("/app/index.html");
  });

  it("leaves real files alone", () => {
    expect(uriFor("/app/_expo/static/js/web/entry-abc123.js")).toBe(
      "/app/_expo/static/js/web/entry-abc123.js",
    );
    expect(uriFor("/app/assets/wa-sqlite.wasm")).toBe("/app/assets/wa-sqlite.wasm");
    expect(uriFor("/app/favicon.ico")).toBe("/app/favicon.ico");
  });

  it("adds the trailing slash, so relative links inside the page resolve", () => {
    const reply = handler(event("/app")) as Reply;

    expect(reply.statusCode).toBe(308);
    expect(reply.headers.location).toEqual({ value: "/app/" });
  });
});

describe("to-app", () => {
  it("redirects to the phone app", () => {
    const reply = load("to-app.js")(event("/")) as Reply;

    expect(reply.statusCode).toBe(302);
    expect(reply.headers.location).toEqual({ value: "/app/" });
  });
});
