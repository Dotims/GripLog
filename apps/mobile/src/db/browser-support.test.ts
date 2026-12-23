import { canRunDatabase } from "./browser-support";

describe("canRunDatabase", () => {
  it("is true on an isolated page with shared memory", () => {
    expect(canRunDatabase({ crossOriginIsolated: true, SharedArrayBuffer })).toBe(true);
  });

  it("is false where the page is not isolated, as in Safari", () => {
    expect(canRunDatabase({ crossOriginIsolated: false, SharedArrayBuffer })).toBe(false);
    expect(canRunDatabase({ SharedArrayBuffer })).toBe(false);
  });

  it("is false where shared memory is missing", () => {
    expect(canRunDatabase({ crossOriginIsolated: true })).toBe(false);
  });
});
