import { describe, expect, it } from "vitest";

import { change, setupTestApp, workout } from "./helpers";

const { app, signUp } = setupTestApp();

type Headers = Record<string, string>;

async function gql<T>(headers: Headers, query: string, variables: Record<string, unknown> = {}) {
  const response = await app.request("/graphql", {
    method: "POST",
    headers,
    body: JSON.stringify({ query, variables }),
  });
  return (await response.json()) as { data: T; errors?: { message: string }[] };
}

async function pushWorkouts(headers: Headers, titles: string[], day = 10) {
  const changes = titles.map((title, i) =>
    change(
      workout({
        title,
        startedAt: `2026-10-${day + i}T10:00:00.000Z`,
        endedAt: `2026-10-${day + i}T11:00:00.000Z`,
      }),
    ),
  );
  await app.request("/sync/push", { method: "POST", headers, body: JSON.stringify({ changes }) });
}

const FEED = /* GraphQL */ `
  query Feed($after: String) {
    feed(first: 2, after: $after) {
      nextCursor
      items {
        id
        title
        volumeKg
        setCount
        likeCount
        likedByMe
        user {
          name
        }
        exercises {
          name
          sets {
            weightKg
            reps
          }
        }
      }
    }
  }
`;

type FeedData = {
  feed: {
    nextCursor: string | null;
    items: {
      id: string;
      title: string;
      volumeKg: number;
      likeCount: number;
      likedByMe: boolean;
      user: { name: string };
      exercises: { name: string }[];
    }[];
  };
};

describe("GraphQL feed", () => {
  it("requires a session", async () => {
    const response = await app.request("/graphql", { method: "POST", body: "{}" });
    expect(response.status).toBe(401);
  });

  it("shows my workouts and those of people I follow, newest first", async () => {
    const me = await signUp("me@example.com", "Radek");
    const friend = await signUp("friend@example.com", "Ola");
    const stranger = await signUp("stranger@example.com", "Nobody");
    await pushWorkouts(me.headers, ["My push"], 10);
    await pushWorkouts(friend.headers, ["Ola legs"], 12);
    await pushWorkouts(stranger.headers, ["Secret"], 14);

    const followed = await gql<{ follow: { followedByMe: boolean } }>(
      me.headers,
      `mutation($id: ID!) { follow(userId: $id) { followedByMe } }`,
      { id: friend.userId },
    );
    expect(followed.data.follow.followedByMe).toBe(true);

    const { data } = await gql<FeedData>(me.headers, FEED);
    expect(data.feed.items.map((w) => `${w.user.name}: ${w.title}`)).toEqual([
      "Ola: Ola legs",
      "Radek: My push",
    ]);
    expect(data.feed.items[0]).toMatchObject({
      volumeKg: 640,
      exercises: [{ name: "Barbell Bench Press - Medium Grip" }],
    });
  });

  it("pages with a cursor without repeating items", async () => {
    const me = await signUp("pager@example.com");
    await pushWorkouts(me.headers, ["One", "Two", "Three"], 10);

    const first = await gql<FeedData>(me.headers, FEED);
    const second = await gql<FeedData>(me.headers, FEED, { after: first.data.feed.nextCursor });

    expect(first.data.feed.items.map((w) => w.title)).toEqual(["Three", "Two"]);
    expect(second.data.feed.items.map((w) => w.title)).toEqual(["One"]);
    expect(second.data.feed.nextCursor).toBeNull();
  });

  it("counts likes and knows which ones are mine", async () => {
    const me = await signUp("liker@example.com");
    const friend = await signUp("liked@example.com");
    await pushWorkouts(friend.headers, ["Heavy day"]);
    await gql(me.headers, `mutation($id: ID!) { follow(userId: $id) { id } }`, {
      id: friend.userId,
    });
    const { data } = await gql<FeedData>(me.headers, FEED);
    const id = data.feed.items[0]!.id;

    const like = `mutation($id: ID!) { likeWorkout(workoutId: $id) { likeCount likedByMe } }`;
    await gql(me.headers, like, { id });
    const again = await gql<{ likeWorkout: { likeCount: number; likedByMe: boolean } }>(
      me.headers,
      like,
      { id },
    );

    expect(again.data.likeWorkout).toEqual({ likeCount: 1, likedByMe: true });
  });

  it("rejects a forged cursor with a clear error", async () => {
    const me = await signUp("forger@example.com");
    const result = await gql<FeedData>(me.headers, FEED, { after: "not-a-cursor" });
    expect(result.errors?.[0]?.message).toBe("Invalid cursor");
  });

  it("finds people by name but not myself", async () => {
    const me = await signUp("finder@example.com", "Radek Finder");
    await signUp("ola@example.com", "Ola Radecka");
    const { data } = await gql<{ searchUsers: { name: string }[] }>(
      me.headers,
      `{ searchUsers(query: "rad") { name } }`,
    );
    expect(data.searchUsers.map((u) => u.name)).toEqual(["Ola Radecka"]);
  });

  it("suggests people I do not follow yet, the most active first", async () => {
    const me = await signUp("suggest@example.com", "Radek");
    const busy = await signUp("busy@example.com", "Kuba");
    const quiet = await signUp("quiet@example.com", "Ania");
    const followed = await signUp("followed@example.com", "Ola");
    await pushWorkouts(busy.headers, ["One", "Two"]);
    await pushWorkouts(followed.headers, ["Three", "Four", "Five"]);
    await gql(me.headers, `mutation($id: ID!) { follow(userId: $id) { id } }`, {
      id: followed.userId,
    });

    const { data } = await gql<{ suggestedUsers: { id: string; name: string }[] }>(
      me.headers,
      `{ suggestedUsers { id name } }`,
    );
    expect(data.suggestedUsers.map((u) => u.name)).toEqual(["Kuba", "Ania"]);
    expect(data.suggestedUsers[1]!.id).toBe(quiet.userId);
  });
});

describe("GraphQL following", () => {
  it("lists the people I follow, and nobody else's list", async () => {
    const me = await signUp("lists@example.com", "Radek");
    const ola = await signUp("ola-followed@example.com", "Ola");
    const kuba = await signUp("kuba-followed@example.com", "Kuba");
    await signUp("stranger@example.com", "Stranger");
    const follow = (headers: Record<string, string>, id: string) =>
      gql(headers, `mutation($id: ID!) { follow(userId: $id) { id } }`, { id });
    await follow(me.headers, ola.userId);
    await follow(me.headers, kuba.userId);
    await follow(ola.headers, kuba.userId);

    const mine = await gql<{ following: { name: string }[] }>(me.headers, `{ following { name } }`);
    const olas = await gql<{ following: { name: string }[] }>(
      ola.headers,
      `{ following { name } }`,
    );

    expect(mine.data.following.map((u) => u.name)).toEqual(["Kuba", "Ola"]);
    expect(olas.data.following.map((u) => u.name)).toEqual(["Kuba"]);
  });
});

describe("GraphQL progress", () => {
  it("lists my exercises and charts their progress with a suggestion", async () => {
    const me = await signUp("progress@example.com");
    await pushWorkouts(me.headers, ["Week 1", "Week 2"], 10);

    const { data } = await gql<{
      myExercises: { exerciseId: string; name: string; sessionCount: number }[];
      exerciseProgress: {
        points: { bestOneRepMax: number; volumeKg: number }[];
        suggestion: { kind: string };
      };
    }>(
      me.headers,
      `{
        myExercises { exerciseId name sessionCount }
        exerciseProgress(exerciseId: "Barbell_Bench_Press_-_Medium_Grip") {
          points { bestOneRepMax volumeKg }
          suggestion { kind }
        }
      }`,
    );

    expect(data.myExercises).toEqual([
      {
        exerciseId: "Barbell_Bench_Press_-_Medium_Grip",
        name: "Barbell Bench Press - Medium Grip",
        sessionCount: 2,
      },
    ]);
    expect(data.exerciseProgress.points).toEqual([
      { bestOneRepMax: 99.3, volumeKg: 640 },
      { bestOneRepMax: 99.3, volumeKg: 640 },
    ]);
    expect(data.exerciseProgress.suggestion.kind).toBe("add_reps");
  });
});
