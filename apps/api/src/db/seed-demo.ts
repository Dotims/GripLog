// Demo accounts, written through the public API: the same script seeds a local database and a
// deployment, and every run brings the accounts back to the same state.
// Usage: npm run db:seed-demo -w @griplog/api [-- --url https://griplog.example] [--follower you@example.com]
// Seeding a deployment needs DEMO_EMAIL and SEED_TOKEN, the same values the server runs with.
import { catalogueName } from "@griplog/catalogue";
import {
  demoHistory,
  SYNC_PUSH_LIMIT,
  syncPullResponseSchema,
  syncPushResponseSchema,
  type SetType,
  type SyncChange,
  type SyncRoutine,
  type SyncWorkout,
} from "@griplog/core";
import { createHash, createHmac, randomBytes } from "node:crypto";

/** Fine for a database on your own machine; a deployment has to bring its own. */
const LOCAL_PASSWORD = "griplog-demo-2026";
/** Every listed session of an athlete also happened in each of this many earlier weeks. */
const HISTORY_WEEKS = 25;

/** [exercise id, sets as "weight x reps"], a weight of 0 is bodyweight. */
type Lift = [string, string[]];
type Session = { title: string; daysAgo: number; hour: number; minutes: number; lifts: Lift[] };
type Athlete = { name: string; email: string; handle: string; sessions: Session[] };

const ATHLETES: Athlete[] = [
  {
    name: "Ola Kowalska",
    email: "ola@griplog.dev",
    handle: "ola",
    sessions: [
      {
        title: "Lower A",
        daysAgo: 0,
        hour: 7,
        minutes: 68,
        lifts: [
          ["Barbell_Squat", ["60x8", "80x5", "80x5", "80x5"]],
          ["Romanian_Deadlift", ["70x8", "70x8", "70x8"]],
          ["Leg_Press", ["140x10", "140x10", "160x8"]],
          ["Lying_Leg_Curls", ["35x12", "35x12"]],
        ],
      },
      {
        title: "Upper A",
        daysAgo: 2,
        hour: 18,
        minutes: 61,
        lifts: [
          ["Dumbbell_Bench_Press", ["20x10", "22.5x8", "22.5x8"]],
          ["Wide-Grip_Lat_Pulldown", ["45x10", "50x8", "50x8"]],
          ["Side_Lateral_Raise", ["8x15", "8x15", "8x12"]],
        ],
      },
    ],
  },
  {
    name: "Kuba Nowak",
    email: "kuba@griplog.dev",
    handle: "kuba",
    sessions: [
      {
        title: "Push",
        daysAgo: 1,
        hour: 19,
        minutes: 74,
        lifts: [
          ["Barbell_Bench_Press_-_Medium_Grip", ["60x10", "100x5", "102.5x5", "102.5x4"]],
          ["Incline_Dumbbell_Press", ["34x10", "34x9", "34x8"]],
          ["Standing_Military_Press", ["50x8", "50x8", "50x7"]],
          ["Triceps_Pushdown", ["30x12", "30x12", "30x10"]],
        ],
      },
      {
        title: "Pull",
        daysAgo: 3,
        hour: 18,
        minutes: 66,
        lifts: [
          ["Barbell_Deadlift", ["100x5", "160x3", "180x2"]],
          ["Pullups", ["0x10", "0x8", "0x8"]],
          ["Seated_Cable_Rows", ["65x10", "70x10", "70x9"]],
          ["Hammer_Curls", ["16x12", "16x10"]],
        ],
      },
    ],
  },
  {
    name: "Marta Zielińska",
    email: "marta@griplog.dev",
    handle: "marta",
    sessions: [
      {
        title: "Full body",
        daysAgo: 1,
        hour: 6,
        minutes: 52,
        lifts: [
          ["Barbell_Squat", ["50x8", "55x8", "55x8"]],
          ["Bent_Over_Barbell_Row", ["40x10", "40x10", "40x10"]],
          ["Dumbbell_Bench_Press", ["16x10", "16x10", "16x9"]],
          ["Barbell_Curl", ["20x12", "20x10"]],
        ],
      },
    ],
  },
];

/** A UUID derived from a name, so every run writes the same rows. */
function stableId(...parts: (string | number)[]): string {
  // Keyed on a deployment: the script is public, and an id anyone can work out can be taken first.
  const digest = url && seedToken ? createHmac("sha256", seedToken) : createHash("sha256");
  const hex = digest.update(parts.join("/")).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

/** About 0.6 % lighter per week back, in plate steps, so the charts climb towards today. */
function weightBack(weightKg: number, week: number): number {
  if (week === 0) return weightKg;
  return Math.max(2.5, Math.round((weightKg * (1 - 0.006 * week)) / 2.5) * 2.5);
}

/** A number from 0 to 255, the same on every run, for the small irregularities of a real log. */
function chance(athlete: Athlete, index: number, week: number, what: string): number {
  return parseInt(stableId(athlete.email, index, week, what).slice(0, 2), 16);
}

/** Roughly one past session in six was missed. */
function missed(athlete: Athlete, index: number, week: number): boolean {
  return week > 0 && chance(athlete, index, week, "missed") < 42;
}

function toWorkout(
  athlete: Athlete,
  session: Session,
  index: number,
  week: number,
  now: Date,
): SyncWorkout {
  // Past sessions drift a day either way, so the calendar does not look ruled.
  const drift = week === 0 ? 0 : (chance(athlete, index, week, "drift") % 3) - 1;
  const start = new Date(now);
  start.setDate(start.getDate() - session.daysAgo - week * 7 + drift);
  start.setHours(session.hour, 10, 0, 0);
  // A session later today than now has not happened yet, so it moves a day back.
  if (start > now) start.setDate(start.getDate() - 1);
  const end = new Date(start.getTime() + session.minutes * 60_000);
  // Week 0 keeps the ids it had before the history existed, so a re-run updates those rows.
  const key = week === 0 ? [athlete.email, index] : [athlete.email, index, `week-${week}`];

  return {
    id: stableId(...key),
    title: session.title,
    notes: null,
    startedAt: start.toISOString(),
    endedAt: end.toISOString(),
    routineId: null,
    source: "app",
    updatedAt: now.toISOString(),
    deletedAt: null,
    exercises: session.lifts.map(([exerciseId, sets], position) => {
      if (!catalogueName(exerciseId)) throw new Error(`Unknown exercise ${exerciseId}`);
      return {
        id: stableId(...key, position),
        exerciseId,
        position,
        notes: null,
        supersetId: null,
        sets: sets.map((set, setPosition) => {
          const [weight, reps] = set.split("x").map(Number);
          const type: SetType = setPosition === 0 && sets.length > 3 ? "warmup" : "normal";
          return {
            id: stableId(...key, position, setPosition),
            position: setPosition,
            type,
            weightKg: weight ? weightBack(weight, week) : null,
            reps: reps ?? null,
            repsMax: null,
            rpe: null,
            durationSeconds: null,
            distanceMeters: null,
          };
        }),
      };
    }),
  };
}

type Send = (path: string, init?: RequestInit) => Promise<Response>;
type Login = { id: string; headers: Record<string, string> };

const flag = (name: string) => {
  const at = process.argv.indexOf(name);
  return at > 0 ? process.argv[at + 1] : undefined;
};

const url = (flag("--url") ?? process.env.SEED_URL)?.replace(/\/+$/, "");
const followerEmail = flag("--follower");
if (url && followerEmail) throw new Error("--follower works on a local database only.");

// The server compares this token before it lets anyone write to the demo account.
const seedToken = process.env.SEED_TOKEN ?? (url ? undefined : randomBytes(24).toString("hex"));
// On a deployment the address is not guessed: the script must mean the account the server guards.
const demoEmail = process.env.DEMO_EMAIL ?? (url ? undefined : "demo@griplog.dev");
if (!seedToken || !demoEmail) {
  throw new Error("Set DEMO_EMAIL and SEED_TOKEN, as on the server, to seed a deployment.");
}

const DEMO = { name: "Alex Demo", email: demoEmail.toLowerCase(), handle: "alex" };
// Athletes of a deployment get a password nobody was told: it follows from the seed token.
const athletePassword = url
  ? createHmac("sha256", seedToken).update("athlete-password").digest("base64url")
  : LOCAL_PASSWORD;
// Visitors enter the demo account without a password, so on a deployment it is thrown away.
const demoPassword = url ? randomBytes(24).toString("base64url") : LOCAL_PASSWORD;

/** In-process against DATABASE_URL: the real routes and the demo guard, without the limits. */
async function localApp() {
  const [{ createApp }, { createAuth }, { loadEnv }, { createDatabase }, { runMigrations }] =
    await Promise.all([
      import("../app"),
      import("../auth"),
      import("../env"),
      import("./client"),
      import("./migrate"),
    ]);
  const env = {
    ...loadEnv(),
    DEMO_EMAIL: DEMO.email,
    SEED_TOKEN: seedToken,
    SIGNUP_DAILY_CAP: undefined,
  };
  await runMigrations(env.DATABASE_URL);
  const { db, close } = createDatabase(env.DATABASE_URL);
  const auth = createAuth(db, env, { rateLimit: false });
  const app = createApp({ db, auth, env, rateLimits: false });
  const send: Send = async (path, init) => app.request(path, init);
  return { send, db, close };
}

const local = url ? null : await localApp();
/** Without the seed token: what any visitor signed in to the demo account can do. */
const sendAsVisitor: Send = local
  ? local.send
  : async (path, init) => {
      // In production the auth routes refuse a request that names no origin, as browsers always do.
      const headers = { ...init?.headers, Origin: new URL(url!).origin };
      for (let attempt = 1; ; attempt += 1) {
        const response = await fetch(`${url}${path}`, { ...init, headers });
        const wait = Number(
          response.headers.get("retry-after") ?? response.headers.get("x-retry-after") ?? 30,
        );
        // Over a rate limit: the server says when to come back, so a rerun does not just fail.
        if (response.status !== 429 || attempt === 3 || wait > 90) return response;
        console.log(`Rate limited on ${path}, waiting ${wait} s`);
        await new Promise((resolve) => setTimeout(resolve, wait * 1000));
      }
    };
const send: Send = (path, init) =>
  sendAsVisitor(path, { ...init, headers: { ...init?.headers, "x-seed-token": seedToken } });

const json = { "Content-Type": "application/json" };
const post = (body: unknown, headers: Record<string, string> = json): RequestInit => ({
  method: "POST",
  headers,
  body: JSON.stringify(body),
});

async function loginFrom(response: Response, email: string): Promise<Login> {
  const token = response.headers.get("set-auth-token");
  if (!response.ok || !token) throw new Error(`Could not sign in ${email}: ${response.status}`);
  const { user } = (await response.json()) as { user: { id: string; email: string } };
  if (user.email !== email) throw new Error(`Asked for ${email}, the server opened ${user.email}.`);
  return { id: user.id, headers: { ...json, Authorization: `Bearer ${token}` } };
}

/** Signs an athlete in, and up on the first run when there is nobody to sign in. */
async function signIn(account: { name: string; email: string }): Promise<Login> {
  const credentials = { email: account.email, password: athletePassword };
  let response = await send("/api/auth/sign-in/email", post(credentials));
  if (response.status === 401) {
    response = await send("/api/auth/sign-up/email", post({ ...credentials, name: account.name }));
  }
  return loginFrom(response, account.email);
}

/** The shared account is entered the way visitors enter it; signing up only makes it exist. */
async function signInDemo(): Promise<Login> {
  const { name, email } = DEMO;
  const enter = () => send("/api/auth/sign-in/demo", post({}));
  let response = await enter();
  if (response.status === 404) {
    await send("/api/auth/sign-up/email", post({ email, password: demoPassword, name }));
    response = await enter();
  }
  const login = await loginFrom(response, email);

  // An empty push is invalid and writes nothing; only the guard answers it with 403.
  const empty = post({ changes: [] }, login.headers);
  if ((await sendAsVisitor("/sync/push", empty)).status !== 403) {
    throw new Error(`The server does not guard ${email}: a visitor could write to it.`);
  }
  if ((await send("/sync/push", empty)).status === 403) {
    throw new Error("The server refused the seed token.");
  }
  return login;
}

async function push(login: Login, changes: SyncChange[]): Promise<void> {
  for (let start = 0; start < changes.length; start += SYNC_PUSH_LIMIT) {
    const batch = changes.slice(start, start + SYNC_PUSH_LIMIT);
    const response = await send("/sync/push", post({ changes: batch }, login.headers));
    if (!response.ok) throw new Error(`Sync failed: ${response.status} ${await response.text()}`);
    // Every change is newer than what is stored, so a skipped one hit a row of another account.
    const { skipped } = syncPushResponseSchema.parse(await response.json());
    if (skipped.length > 0) {
      throw new Error(
        `${skipped.length} changes were refused: their ids belong to another account.`,
      );
    }
  }
}

async function graphql<Data = unknown>(
  login: Login,
  query: string,
  variables: Record<string, unknown>,
): Promise<Data> {
  const response = await send("/graphql", post({ query, variables }, login.headers));
  const { data, errors } = (await response.json()) as {
    data?: Data;
    errors?: { message: string }[];
  };
  if (errors?.length || !data) throw new Error(`GraphQL: ${errors?.[0]?.message ?? "no data"}`);
  return data;
}

const publish = (login: Login, handle: string) =>
  graphql(
    login,
    `
      mutation ($handle: String!) {
        updatePublicProfile(handle: $handle, isPublic: true) {
          handle
        }
      }
    `,
    { handle },
  );
const follow = (login: Login, userId: string) =>
  graphql(
    login,
    `
      mutation ($userId: ID!) {
        follow(userId: $userId) {
          id
        }
      }
    `,
    { userId },
  );
const unfollow = (login: Login, userId: string) =>
  graphql(
    login,
    `
      mutation ($userId: ID!) {
        unfollow(userId: $userId) {
          id
        }
      }
    `,
    { userId },
  );
const like = (login: Login, workoutId: string, on = true) =>
  graphql(
    login,
    `mutation ($workoutId: ID!) { ${on ? "likeWorkout" : "unlikeWorkout"}(workoutId: $workoutId) { id } }`,
    { workoutId },
  );

/** The workouts in the account's feed that it has liked: what visitors left behind. */
async function likedInFeed(login: Login): Promise<string[]> {
  type Page = { feed: { nextCursor: string | null; items: { id: string; likedByMe: boolean }[] } };
  const liked: string[] = [];
  for (let after: string | null = null; ;) {
    const { feed }: Page = await graphql<Page>(
      login,
      `
        query ($after: String) {
          feed(first: 50, after: $after) {
            nextCursor
            items {
              id
              likedByMe
            }
          }
        }
      `,
      { after },
    );
    liked.push(...feed.items.filter((item) => item.likedByMe).map((item) => item.id));
    if (!feed.nextCursor) return liked;
    after = feed.nextCursor;
  }
}

/** Rows the account still has on the server but the script no longer writes, as deletions. */
function gone<Row extends { id: string }>(stored: Row[], current: { id: string }[], stamp: string) {
  const ids = new Set(current.map((row) => row.id));
  return stored
    .filter((row) => !ids.has(row.id))
    .map((row) => ({ ...row, updatedAt: stamp, deletedAt: stamp }));
}

/** Every workout and routine the account has on the server, tombstones left out. */
async function storedRows(login: Login) {
  const workouts: SyncWorkout[] = [];
  const routines: SyncRoutine[] = [];
  for (let cursor = "0"; ;) {
    const response = await send(`/sync/pull?cursor=${cursor}&limit=500`, {
      headers: login.headers,
    });
    if (!response.ok) throw new Error(`Pull failed: ${response.status}`);
    const page = syncPullResponseSchema.parse(await response.json());
    workouts.push(...page.workouts.filter((workout) => !workout.deletedAt));
    routines.push(...page.routines.filter((routine) => !routine.deletedAt));
    if (!page.hasMore) return { workouts, routines };
    cursor = page.cursor;
  }
}

/** The shared account: a year of generated training, replaced whole so visitors' traces go. */
async function seedDemoAccount(login: Login, now: Date, athletes: Login[]) {
  const stamp = now.toISOString();
  const history = demoHistory(now);
  const change = (...key: (string | number)[]) => stableId("demo", "change", ...key, stamp);

  // The generator hands out the ids, the same ones the phone app's own demo data gets.
  const routines: SyncRoutine[] = history.routines.map((routine, position) => ({
    id: routine.id,
    name: routine.name,
    notes: routine.notes,
    position,
    updatedAt: stamp,
    deletedAt: null,
    exercises: routine.exercises.map((exercise, at) => ({
      ...exercise,
      position: at,
      notes: null,
      sets: exercise.sets.map((set, setAt) => ({
        ...set,
        position: setAt,
        weightKg: null,
        distanceMeters: null,
      })),
    })),
  }));
  const workouts: SyncWorkout[] = history.workouts.map((workout) => ({
    id: workout.id,
    title: workout.title,
    notes: workout.notes,
    startedAt: workout.startedAt,
    endedAt: workout.endedAt,
    routineId: workout.routineId,
    source: "app",
    updatedAt: stamp,
    deletedAt: null,
    exercises: workout.exercises.map((exercise, at) => ({
      ...exercise,
      position: at,
      sets: exercise.sets.map((set, setAt) => ({ ...set, position: setAt })),
    })),
  }));

  // What the generator no longer has (a week that rolled out of the year) is deleted.
  const stored = await storedRows(login);
  const staleWorkouts = gone(stored.workouts, workouts, stamp);
  const staleRoutines = gone(stored.routines, routines, stamp);

  const { firstName, lastName, bio } = history.profile;
  await push(login, [
    {
      changeId: change("profile"),
      entity: "profile",
      data: { firstName, lastName, bio, updatedAt: stamp },
    },
    ...[...routines, ...staleRoutines].map((data): SyncChange => ({
      changeId: change("routine", data.id),
      entity: "routine",
      data,
    })),
    ...[...workouts, ...staleWorkouts].map((data): SyncChange => ({
      changeId: change(data.id),
      entity: "workout",
      data,
    })),
  ]);
  await publish(login, DEMO.handle);

  // The account follows the athletes and nobody else, whatever state it was left in.
  const { following } = await graphql<{ following: { id: string }[] }>(
    login,
    `
      query {
        following {
          id
        }
      }
    `,
    {},
  );
  const expected = new Set(athletes.map((athlete) => athlete.id));
  const strangers = following.filter((followed) => !expected.has(followed.id));
  for (const stranger of strangers) await unfollow(login, stranger.id);

  const latest = workouts.slice(-3).map((workout) => workout.id);
  for (const [index, athlete] of athletes.entries()) {
    await follow(login, athlete.id);
    await follow(athlete, login.id);
    // Three, two and one like on the newest sessions, so the counts differ.
    for (const workoutId of latest.slice(index)) await like(athlete, workoutId);
  }
  // Whatever visitors liked through the shared account is cleared.
  const visitorLikes = await likedInFeed(login);
  for (const workoutId of visitorLikes) await like(login, workoutId, false);
  return {
    workouts: workouts.length,
    removed: staleWorkouts.length + staleRoutines.length,
    likesCleared: visitorLikes.length,
    unfollowed: strangers.length,
  };
}

const now = new Date();

try {
  // First, so a wrong token or an unguarded server stops the run before it creates anyone.
  const demoLogin = await signInDemo();
  const athletes: Login[] = [];
  for (const athlete of ATHLETES) {
    const login = await signIn(athlete);
    // Half a year: this week's sessions repeat in the weeks before, lighter and less regular.
    const workouts: SyncWorkout[] = [];
    for (let week = 0; week <= HISTORY_WEEKS; week += 1) {
      athlete.sessions.forEach((session, index) => {
        if (!missed(athlete, index, week)) {
          workouts.push(toWorkout(athlete, session, index, week, now));
        }
      });
    }
    // Sessions the script no longer writes, such as those of a run with other ids, are deleted.
    const stale = gone((await storedRows(login)).workouts, workouts, now.toISOString());
    await push(
      login,
      [...workouts, ...stale].map((data) => ({
        changeId: stableId(athlete.email, data.id, now.toISOString()),
        entity: "workout",
        data,
      })),
    );
    // Demo athletes opt in to a public page, so /u/<handle> has something to show.
    await publish(login, athlete.handle);
    athletes.push(login);
    console.log(`${athlete.name}: ${workouts.length} workouts, public at /u/${athlete.handle}`);
  }
  for (const a of athletes) {
    for (const b of athletes) if (a !== b) await follow(a, b.id);
  }

  const demo = await seedDemoAccount(demoLogin, now, athletes);
  console.log(
    `${DEMO.name} (${DEMO.email}): ${demo.workouts} workouts, ${demo.removed} removed, ` +
      `${demo.likesCleared} likes cleared, ${demo.unfollowed} unfollowed, public at /u/${DEMO.handle}`,
  );

  if (local && followerEmail) {
    const [{ eq }, { follows, user }] = await Promise.all([
      import("drizzle-orm"),
      import("./schema"),
    ]);
    const [follower] = await local.db.select().from(user).where(eq(user.email, followerEmail));
    if (!follower) throw new Error(`No account for ${followerEmail}`);
    await local.db
      .insert(follows)
      .values(athletes.map((athlete) => ({ followerId: follower.id, followeeId: athlete.id })))
      .onConflictDoNothing();
    console.log(`${followerEmail} now follows the athletes`);
  }
  if (local) console.log(`Local demo accounts share the password ${LOCAL_PASSWORD}`);
} finally {
  await local?.close();
}
