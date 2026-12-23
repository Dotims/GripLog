import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { graphql } from "@/lib/graphql";
import type { FeedPage } from "@/lib/likes";
import { workoutQuery, type FeedWorkout, type WorkoutDetail } from "@/lib/queries";

import { LikeButton } from "./LikeButton";

vi.mock("@/lib/graphql", () => ({ graphql: vi.fn() }));

const base = {
  id: "w1",
  title: "Push day",
  startedAt: "2026-10-14T17:00:00.000Z",
  durationSeconds: 3120,
  volumeKg: 8420,
  setCount: 18,
  likeCount: 2,
  likedByMe: false,
  user: { id: "u2", name: "Ola", isMe: false },
};
const detail: WorkoutDetail = { ...base, notes: null, exercises: [] };
const card: FeedWorkout = { ...base, exercises: [] };
const feedPage: FeedPage = { feed: { items: [card], nextCursor: null } };

/** Reads the workout from the cache the way the page does, so optimistic writes reach the button. */
function WorkoutLike() {
  const { data } = useQuery(workoutQuery("w1"));
  return data?.workout ? <LikeButton workout={data.workout} /> : null;
}

function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity }, mutations: { retry: false } },
  });
  client.setQueryData(["workout", "w1"], { workout: detail });
  client.setQueryData(["feed"], { pages: [feedPage], pageParams: [null] });
  render(
    <QueryClientProvider client={client}>
      <WorkoutLike />
    </QueryClientProvider>,
  );
  const feedLikes = () =>
    client.getQueryData<{ pages: FeedPage[] }>(["feed"])!.pages[0]!.feed.items[0]!.likeCount;
  return { client, feedLikes, user: userEvent.setup() };
}

/** Answers the like mutation with the given promise and every refetch with the given server state. */
function mockServer(mutation: Promise<unknown>, likedOnServer: boolean) {
  const server = { likedByMe: likedOnServer, likeCount: likedOnServer ? 3 : 2 };
  vi.mocked(graphql).mockImplementation((query: string) => {
    if (query.includes("likeWorkout")) return mutation as Promise<never>;
    const body = query.includes("feed(")
      ? { feed: { items: [{ ...card, ...server }], nextCursor: null } }
      : { workout: { ...detail, ...server } };
    return Promise.resolve(body as never);
  });
}

describe("LikeButton", () => {
  beforeEach(() => {
    vi.mocked(graphql).mockReset();
  });

  it("shows the like before the server has answered", async () => {
    let resolve!: (value: unknown) => void;
    mockServer(new Promise((done) => (resolve = done)), true);
    const { client, feedLikes, user } = setup();

    await user.click(screen.getByRole("button", { name: /2 likes/ }));

    const button = await screen.findByRole("button", { name: /3 likes/ });
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(feedLikes()).toBe(3);
    expect(graphql).toHaveBeenCalledTimes(1);
    expect(vi.mocked(graphql).mock.calls[0]![0]).toContain("likeWorkout(workoutId: $id)");

    resolve({ likeWorkout: { id: "w1" } });
    // Once the server confirms, the mounted workout is read again and the feed is marked stale.
    await waitFor(() => expect(graphql).toHaveBeenCalledTimes(2));
    expect(client.getQueryState(["feed"])?.isInvalidated).toBe(true);
    expect(screen.getByRole("button", { name: /3 likes/ })).toHaveAttribute("aria-pressed", "true");
  });

  it("takes the like back when the server refuses it", async () => {
    let reject!: (reason: Error) => void;
    mockServer(new Promise((_done, fail) => (reject = fail)), false);
    const { feedLikes, user } = setup();

    await user.click(screen.getByRole("button", { name: /2 likes/ }));
    await screen.findByRole("button", { name: /3 likes/ });

    reject(new Error("Network down"));

    const button = await screen.findByRole("button", { name: /2 likes/ });
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(feedLikes()).toBe(2);
    expect(await screen.findByRole("alert")).toHaveTextContent("The like did not go through");
  });

  it("sends an unlike for a workout that is already liked", async () => {
    mockServer(Promise.resolve({ unlikeWorkout: { id: "w1" } }), false);
    const { client, user } = setup();
    client.setQueryData(["workout", "w1"], {
      workout: { ...detail, likedByMe: true, likeCount: 3 },
    });

    await user.click(await screen.findByRole("button", { name: /3 likes/ }));

    expect(await screen.findByRole("button", { name: /2 likes/ })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(vi.mocked(graphql).mock.calls[0]![0]).toContain("unlikeWorkout(workoutId: $id)");
  });
});
