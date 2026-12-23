import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { graphql, GraphqlError, SignedOutError } from "./graphql";
import { READ_ONLY_MESSAGE } from "./read-only";

const assign = vi.fn();
const fetchMock = vi.fn<typeof fetch>();

function answers(status: number, body: unknown) {
  fetchMock.mockResolvedValue({ status, json: () => Promise.resolve(body) } as Response);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("location", { pathname: "/progress", search: "?exercise=squat", assign });
});
afterEach(() => vi.unstubAllGlobals());

describe("graphql", () => {
  it("posts to this origin with the session cookie and returns the data", async () => {
    answers(200, { data: { me: { name: "Ola" } } });

    await expect(graphql("{ me { name } }", { first: 1 })).resolves.toEqual({
      me: { name: "Ola" },
    });
    expect(fetchMock).toHaveBeenCalledWith("/graphql", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: "{ me { name } }", variables: { first: 1 } }),
    });
  });

  it("says in plain words that the demo account cannot change things", async () => {
    answers(200, {
      data: null,
      errors: [{ message: "Forbidden", extensions: { code: "READ_ONLY" } }],
    });

    const error = await graphql("mutation { x }").catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(GraphqlError);
    expect(error).toMatchObject({ code: "READ_ONLY", message: READ_ONLY_MESSAGE });
  });

  it("passes on what the API said for any other refusal", async () => {
    answers(200, { errors: [{ message: "Workout not found" }] });

    await expect(graphql("{ workout }")).rejects.toMatchObject({
      code: null,
      message: "Workout not found",
    });
  });

  it("goes to the login page, remembering this one, when the session has ended", async () => {
    answers(401, null);

    await expect(graphql("{ me { name } }")).rejects.toBeInstanceOf(SignedOutError);
    expect(assign).toHaveBeenCalledWith("/login?next=%2Fprogress%3Fexercise%3Dsquat");
  });
});
