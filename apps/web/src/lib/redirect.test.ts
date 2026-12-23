import { describe, expect, it } from "vitest";

import { loginPath, safeRedirectPath } from "./redirect";

describe("safeRedirectPath", () => {
  it("keeps paths on this site, with their query and hash", () => {
    expect(safeRedirectPath("/progress?exercise=bench#chart")).toBe(
      "/progress?exercise=bench#chart",
    );
    expect(safeRedirectPath("/workouts/1")).toBe("/workouts/1");
  });

  it("falls back for anything that could leave the site", () => {
    for (const target of [
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "javascript:alert(1)",
      "evil.example",
      "",
      null,
      undefined,
    ]) {
      expect(safeRedirectPath(target)).toBe("/");
    }
  });

  it("never loops back to the login page", () => {
    expect(safeRedirectPath("/login?next=/login")).toBe("/");
  });
});

describe("loginPath", () => {
  it("remembers where the visitor was going", () => {
    expect(loginPath("/progress?exercise=squat")).toBe(
      "/login?next=%2Fprogress%3Fexercise%3Dsquat",
    );
    expect(loginPath("/")).toBe("/login");
  });
});
