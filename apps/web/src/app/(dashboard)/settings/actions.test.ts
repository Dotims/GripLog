// @vitest-environment node
import { updateTag } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { serverGraphql, type GraphqlResult } from "@/lib/api";
import { READ_ONLY_MESSAGE } from "@/lib/read-only";

import { savePublicProfile } from "./actions";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ updateTag: vi.fn(), cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn(), notFound: vi.fn() }));
vi.mock("@/lib/session", () => ({ requestCookie: () => Promise.resolve("session=1") }));
vi.mock("@/lib/api", () => ({ serverGraphql: vi.fn() }));

const api = vi.mocked(serverGraphql);

function form(handle: string, isPublic: boolean) {
  const data = new FormData();
  data.set("handle", handle);
  if (isPublic) data.set("isPublic", "on");
  return data;
}

function refused(code: string | null, message: string): GraphqlResult<never> {
  return { ok: false, status: 200, code, message };
}

/** The action asks who is signed in first and saves second. */
function apiAnswers(before: { handle: string | null; isPublic: boolean }, save: unknown) {
  api.mockResolvedValueOnce({ ok: true, data: { me: before } });
  api.mockResolvedValueOnce(save as GraphqlResult<unknown>);
}

beforeEach(() => vi.clearAllMocks());

describe("savePublicProfile", () => {
  it("drops the cached pages of the old and the new address after saving", async () => {
    apiAnswers(
      { handle: "ola", isPublic: true },
      { ok: true, data: { updatePublicProfile: { handle: "ola-k", isPublic: true } } },
    );

    const state = await savePublicProfile({ status: "idle" }, form("ola-k", true));

    expect(state).toEqual({ status: "saved", handle: "ola-k", isPublic: true });
    expect(vi.mocked(updateTag).mock.calls.map(([tag]) => tag)).toEqual([
      "profile:ola",
      "athlete:ola",
      "profile:ola-k",
      "athlete:ola-k",
      "workout:missing",
    ]);
  });

  it("tells the demo account in plain words that it cannot change things", async () => {
    apiAnswers({ handle: "demo", isPublic: true }, refused("READ_ONLY", "Forbidden"));

    const state = await savePublicProfile({ status: "idle" }, form("demo", false));

    expect(state).toMatchObject({ status: "error", message: READ_ONLY_MESSAGE, field: null });
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("puts a taken handle on the handle field, with the API's reason", async () => {
    apiAnswers(
      { handle: null, isPublic: false },
      refused("CONFLICT", "That handle is already taken."),
    );

    const state = await savePublicProfile({ status: "idle" }, form("ola", true));

    expect(state).toMatchObject({
      status: "error",
      message: "That handle is already taken.",
      field: "handle",
      values: { handle: "ola", isPublic: true },
    });
  });

  it("does not ask the API when the handle breaks the rules", async () => {
    const state = await savePublicProfile({ status: "idle" }, form("a", true));

    expect(state).toMatchObject({ status: "error", field: "handle" });
    expect(api).not.toHaveBeenCalled();
  });
});
