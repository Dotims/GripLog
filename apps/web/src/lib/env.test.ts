// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { phoneAppPath } from "./env";

afterEach(() => vi.unstubAllEnvs());

describe("phoneAppPath", () => {
  it("is null where no phone app is served", () => {
    expect(phoneAppPath()).toBeNull();
    vi.stubEnv("PHONE_APP_PATH", "  ");
    expect(phoneAppPath()).toBeNull();
  });

  it.each(["/app/", "/app/index.html", " /app/ "])("takes the path %j on this site", (value) => {
    vi.stubEnv("PHONE_APP_PATH", value);
    expect(phoneAppPath()).toBe(value.trim());
  });

  it.each([
    "https://elsewhere.example/app/",
    "//elsewhere.example/app/",
    "/\\elsewhere.example",
    "app/",
    '/app/"onload="x',
  ])("refuses %j, which is not a plain path on this site", (value) => {
    vi.stubEnv("PHONE_APP_PATH", value);
    expect(phoneAppPath()).toBeNull();
  });
});
