import { readableError, resolveApiUrl } from "./api";

describe("resolveApiUrl", () => {
  it("uses the configured address, without a trailing slash", () => {
    expect(resolveApiUrl("https://api.example.com/", undefined)).toBe("https://api.example.com");
    expect(resolveApiUrl("http://10.0.2.2:3000", "https://griplog.example")).toBe(
      "http://10.0.2.2:3000",
    );
  });

  it("reads a path as the site the page came from", () => {
    expect(resolveApiUrl("/", "https://griplog.example")).toBe("https://griplog.example");
    expect(resolveApiUrl("/backend/", "https://griplog.example")).toBe(
      "https://griplog.example/backend",
    );
  });

  it("falls back to a local server when nothing is configured", () => {
    expect(resolveApiUrl(undefined, undefined)).toBe("http://localhost:3000");
    expect(resolveApiUrl("  ", "https://griplog.example")).toBe("http://localhost:3000");
  });
});

describe("readableError", () => {
  it("hides raw network failures behind one message", () => {
    const android = new TypeError(
      "fetch failed: java.net.ConnectException: Failed to connect to localhost/127.0.0.1:3000",
    );
    expect(readableError(android)).toBe("Can't reach the GripLog server");
    expect(readableError(new TypeError("Network request failed"))).toBe(
      "Can't reach the GripLog server",
    );
  });

  it("keeps messages the server wrote for people", () => {
    expect(readableError(new Error("Invalid email or password"))).toBe("Invalid email or password");
    expect(readableError("User already exists")).toBe("User already exists");
  });

  it("falls back when there is nothing to show", () => {
    expect(readableError(undefined, "Could not sign in")).toBe("Could not sign in");
  });
});
