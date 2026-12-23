import { frameAddress } from "./phone-frame";

const desktop = { width: 1440, topLevel: true, path: "/app/workouts/7?tab=sets" };
const hosted = { baseUrl: "/app", demo: false };

describe("frameAddress", () => {
  it("sends a wide window to the frame page, with the address it came for", () => {
    expect(frameAddress(desktop, hosted)).toBe(
      "/app/frame.html?path=%2Fapp%2Fworkouts%2F7%3Ftab%3Dsets",
    );
  });

  it("tells the frame page when the build opens on sample data", () => {
    expect(frameAddress({ ...desktop, path: "/app/" }, { ...hosted, demo: true })).toBe(
      "/app/frame.html?path=%2Fapp%2F&demo=1",
    );
  });

  it("tells the frame page to isolate itself on a file host", () => {
    const pages = { baseUrl: "/GripLog", demo: true, staticHost: true };
    expect(frameAddress({ ...desktop, path: "/GripLog/" }, pages)).toBe(
      "/GripLog/frame.html?path=%2FGripLog%2F&demo=1&isolate=1",
    );
  });

  it("works at the root of a site, as in development", () => {
    const atRoot = { ...desktop, path: "/" };
    expect(frameAddress(atRoot, { baseUrl: undefined, demo: false })).toBe("/frame.html?path=%2F");
    expect(frameAddress(atRoot, { baseUrl: "/", demo: false })).toBe("/frame.html?path=%2F");
  });

  it("leaves a phone-sized window alone", () => {
    expect(frameAddress({ ...desktop, width: 430 }, hosted)).toBeUndefined();
  });

  it("leaves the app alone inside the frame, or it would frame itself for ever", () => {
    expect(frameAddress({ ...desktop, topLevel: false }, hosted)).toBeUndefined();
  });
});
