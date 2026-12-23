import { shouldIsolate } from "./browser-isolation.web";

const fileHost = { staticHost: true, isolated: false, workers: true, tried: false };

describe("shouldIsolate", () => {
  it("starts on a file host, where the page arrives without its headers", () => {
    expect(shouldIsolate(fileHost)).toBe(true);
  });

  it("leaves a build alone whose server sends the headers itself", () => {
    expect(shouldIsolate({ ...fileHost, staticHost: false })).toBe(false);
  });

  it("is done once the page has come back isolated", () => {
    expect(shouldIsolate({ ...fileHost, isolated: true })).toBe(false);
  });

  it("does not load the page a second time, or a browser that cannot isolate would spin", () => {
    expect(shouldIsolate({ ...fileHost, tried: true })).toBe(false);
  });

  it("does nothing where there are no service workers", () => {
    expect(shouldIsolate({ ...fileHost, workers: false })).toBe(false);
  });
});
