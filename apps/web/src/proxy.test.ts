// @vitest-environment node
import {
  getRedirectUrl,
  getRewrittenUrl,
  unstable_doesMiddlewareMatch,
} from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { config, proxy } from "./proxy";

const SITE = "http://localhost:3001";

function request(path: string, cookie?: string) {
  return new NextRequest(`${SITE}${path}`, cookie ? { headers: { cookie } } : undefined);
}

afterEach(() => vi.unstubAllEnvs());

describe("proxy", () => {
  it.each(["/api/auth/get-session", "/graphql", "/sync/push", "/public/users/ola"])(
    "forwards %s to the API the environment names at that moment",
    (path) => {
      vi.stubEnv("API_URL", "http://api.internal:4000/");
      expect(getRewrittenUrl(proxy(request(`${path}?x=1`)))).toBe(
        `http://api.internal:4000${path}?x=1`,
      );

      vi.stubEnv("API_URL", "http://elsewhere:5000");
      expect(getRewrittenUrl(proxy(request(path)))).toBe(`http://elsewhere:5000${path}`);
    },
  );

  it("sends a visitor without a session to the login page and remembers the target", () => {
    expect(getRedirectUrl(proxy(request("/progress?exercise=squat")))).toBe(
      `${SITE}/login?next=%2Fprogress%3Fexercise%3Dsquat`,
    );
  });

  it("shows the landing at the root to a visitor without a session, isolated for the phone app", () => {
    const response = proxy(request("/"));

    expect(getRewrittenUrl(response)).toBe(`${SITE}/welcome`);
    expect(getRedirectUrl(response)).toBeNull();
    expect(response.headers.get("Cross-Origin-Opener-Policy")).toBe("same-origin");
    expect(response.headers.get("Cross-Origin-Embedder-Policy")).toBe("credentialless");
  });

  it("keeps the root for the dashboard once there is a session, without the isolation headers", () => {
    const response = proxy(request("/", "better-auth.session_token=abc"));

    expect(getRewrittenUrl(response)).toBeNull();
    expect(response.headers.get("Cross-Origin-Opener-Policy")).toBeNull();
    expect(response.headers.get("Cross-Origin-Embedder-Policy")).toBeNull();
  });

  it("has one address for the landing: the path it is built at leads back to the root", () => {
    expect(getRedirectUrl(proxy(request("/welcome")))).toBe(`${SITE}/`);
    expect(getRedirectUrl(proxy(request("/welcome", "better-auth.session_token=abc")))).toBe(
      `${SITE}/`,
    );
  });

  it("redirects on the host it was called by, which is what lets Next send a bare path", () => {
    const behindGateway = new NextRequest("http://something-else.example/settings");

    expect(getRedirectUrl(proxy(behindGateway))).toBe(
      "http://something-else.example/login?next=%2Fsettings",
    );
  });

  it("lets a visitor with a session cookie through", () => {
    const response = proxy(request("/settings", "better-auth.session_token=abc"));

    expect(getRedirectUrl(response)).toBeNull();
    expect(getRewrittenUrl(response)).toBeNull();
  });

  it("runs for the dashboard and the API paths and stays out of the way of public pages", () => {
    const matches = (url: string) => unstable_doesMiddlewareMatch({ config, url });

    for (const url of ["/", "/welcome", "/progress", "/workouts/1", "/settings", "/graphql"]) {
      expect(matches(url), url).toBe(true);
    }
    for (const url of ["/api/auth/sign-in/demo", "/public/workouts/1", "/sync/pull"]) {
      expect(matches(url), url).toBe(true);
    }
    for (const url of ["/login", "/u/ola", "/w/1", "/u/ola/opengraph-image", "/icon.png"]) {
      expect(matches(url), url).toBe(false);
    }
    for (const url of ["/welcome/opengraph-image", "/app/"]) {
      expect(matches(url), url).toBe(false);
    }
  });
});
