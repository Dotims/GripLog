import { describe, expect, it } from "vitest";

import { handleSchema, publicProfileSettingsSchema } from "./public";

describe("handle", () => {
  it("accepts letters, digits, hyphens and underscores", () => {
    for (const handle of ["ola", "kuba_nowak", "lift-3x5", "a1b"]) {
      expect(handleSchema.parse(handle)).toBe(handle);
    }
  });

  it("stores lowercase without the spaces around it", () => {
    expect(handleSchema.parse("  Radek_M ")).toBe("radek_m");
  });

  it("rejects what would not survive in a URL", () => {
    for (const handle of [
      "ab",
      "a".repeat(25),
      "ola kowalska",
      "zielińska",
      "_ola",
      "ola-",
      "a/b",
    ]) {
      expect(handleSchema.safeParse(handle).success, handle).toBe(false);
    }
  });
});

describe("public profile settings", () => {
  it("lets a profile stay private with or without a handle", () => {
    expect(publicProfileSettingsSchema.parse({ handle: null, isPublic: false })).toEqual({
      handle: null,
      isPublic: false,
    });
    expect(publicProfileSettingsSchema.safeParse({ handle: "ola", isPublic: false }).success).toBe(
      true,
    );
  });

  it("refuses to publish a profile that has no handle", () => {
    const result = publicProfileSettingsSchema.safeParse({ handle: null, isPublic: true });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]).toMatchObject({
      path: ["handle"],
      message: "Choose a handle before making the profile public.",
    });
  });
});
