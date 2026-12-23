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
  const hex = createHash("sha256").update(parts.join("/")).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

function toWorkout(athlete: Athlete, session: Session, index: number, now: Date): SyncWorkout {
  const start = new Date(now);
  start.setDate(start.getDate() - session.daysAgo);
  start.setHours(session.hour, 10, 0, 0);
  // A session later today than now has not happened yet, so it moves a day back.
  if (start > now) start.setDate(start.getDate() - 1);
  const end = new Date(start.getTime() + session.minutes * 60_000);
  const key = [athlete.email, index] as const;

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
            weightKg: weight || null,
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

async function graphql(login: Login, query: string, variables: Record<string, unknown>) {
  const response = await send("/graphql", post({ query, variables }, login.headers));
  const { errors } = (await response.json()) as { errors?: { message: string }[] };
  if (errors?.length) throw new Error(`GraphQL: ${errors[0]!.message}`);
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
const like = (login: Login, workoutId: string, on = true) =>
  graphql(
    login,
    `mutation ($workoutId: ID!) { ${on ? "likeWorkout" : "unlikeWorkout"}(workoutId: $workoutId) { id } }`,
    { workoutId },
  );

/** Every workout the account has on the server, tombstones left out. */
async function storedWorkouts(login: Login): Promise<SyncWorkout[]> {
  const found: SyncWorkout[] = [];
  for (let cursor = "0"; ;) {
    const response = await send(`/sync/pull?cursor=${cursor}&limit=500`, {
      headers: login.headers,
    });
    if (!response.ok) throw new Error(`Pull failed: ${response.status}`);
    const page = syncPullResponseSchema.parse(await response.json());
    found.push(...page.workouts.filter((workout) => !workout.deletedAt));
    if (!page.hasMore) return found;
    cursor = page.cursor;
  }
}

/** The shared account: a year of generated training, replaced whole so visitors' traces go. */
async function seedDemoAccount(
  login: Login,
  now: Date,
  athletes: { login: Login; workoutIds: string[] }[],
) {
  const stamp = now.toISOString();
  const history = demoHistory(now);
  const change = (...key: (string | number)[]) => stableId("demo", "change", ...key, stamp);

  const routines: SyncRoutine[] = history.routines.map((routine, position) => ({
    id: stableId("demo", "routine", routine.key),
    name: routine.name,
    notes: routine.notes,
    position,
    updatedAt: stamp,
    deletedAt: null,
    exercises: routine.exercises.map((exercise, at) => ({
      id: stableId("demo", "routine", routine.key, at),
      exerciseId: exercise.exerciseId,
      position: at,
      restSeconds: exercise.restSeconds,
      notes: null,
      supersetId: exercise.supersetId,
      sets: exercise.sets.map((set, setAt) => ({
        id: stableId("demo", "routine", routine.key, at, setAt),
        position: setAt,
        weightKg: null,
        distanceMeters: null,
        ...set,
      })),
    })),
  }));
  const workouts: SyncWorkout[] = history.workouts.map((workout) => ({
    id: stableId("demo", workout.key),
    title: workout.title,
    notes: workout.notes,
    startedAt: workout.startedAt,
    endedAt: workout.endedAt,
    routineId: stableId("demo", "routine", workout.routineKey),
    source: "app",
    updatedAt: stamp,
    deletedAt: null,
    exercises: workout.exercises.map((exercise, at) => ({
      id: stableId("demo", workout.key, at),
      exerciseId: exercise.exerciseId,
      position: at,
      notes: exercise.notes,
      supersetId: exercise.supersetId,
      sets: exercise.sets.map((set, setAt) => ({
        id: stableId("demo", workout.key, at, setAt),
        position: setAt,
        ...set,
      })),
    })),
  }));

  // Sessions the generator no longer has (a week that rolled out of the year) are deleted.
  const current = new Set(workouts.map((workout) => workout.id));
  const stale = (await storedWorkouts(login))
    .filter((workout) => !current.has(workout.id))
    .map((workout) => ({ ...workout, updatedAt: stamp, deletedAt: stamp }));

  const { firstName, lastName, bio } = history.profile;
  await push(login, [
    {
      changeId: change("profile"),
      entity: "profile",
      data: { firstName, lastName, bio, updatedAt: stamp },
    },
    ...routines.map((data): SyncChange => ({
      changeId: change("routine", data.id),
      entity: "routine",
      data,
    })),
    ...[...workouts, ...stale].map((data): SyncChange => ({
      changeId: change(data.id),
      entity: "workout",
      data,
    })),
  ]);
  await publish(login, DEMO.handle);

  const latest = workouts.slice(-3).map((workout) => workout.id);
  for (const [index, athlete] of athletes.entries()) {
    await follow(login, athlete.login.id);
    await follow(athlete.login, login.id);
    // Three, two and one like on the newest sessions, so the counts differ.
    for (const workoutId of latest.slice(index)) await like(athlete.login, workoutId);
    // Whatever visitors liked through the shared account is cleared.
    for (const workoutId of athlete.workoutIds) await like(login, workoutId, false);
  }
  return { workouts: workouts.length, removed: stale.length };
}

const now = new Date();

try {
  // First, so a wrong token or an unguarded server stops the run before it creates anyone.
  const demoLogin = await signInDemo();
  const athletes: { login: Login; workoutIds: string[] }[] = [];
  for (const athlete of ATHLETES) {
    const login = await signIn(athlete);
    const workouts = athlete.sessions.map((s, i) => toWorkout(athlete, s, i, now));
    await push(
      login,
      workouts.map((data, i) => ({
        changeId: stableId(athlete.email, i, now.toISOString()),
        entity: "workout",
        data,
      })),
    );
    // Demo athletes opt in to a public page, so /u/<handle> has something to show.
    await publish(login, athlete.handle);
    athletes.push({ login, workoutIds: workouts.map((workout) => workout.id) });
    console.log(`${athlete.name}: ${workouts.length} workouts, public at /u/${athlete.handle}`);
  }
  for (const a of athletes) {
    for (const b of athletes) if (a !== b) await follow(a.login, b.login.id);
  }

  const demo = await seedDemoAccount(demoLogin, now, athletes);
  console.log(
    `${DEMO.name} (${DEMO.email}): ${demo.workouts} workouts, ${demo.removed} removed, public at /u/${DEMO.handle}`,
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
      .values(
        athletes.map((athlete) => ({ followerId: follower.id, followeeId: athlete.login.id })),
      )
      .onConflictDoNothing();
    console.log(`${followerEmail} now follows the athletes`);
  }
  if (local) console.log(`Local demo accounts share the password ${LOCAL_PASSWORD}`);
} finally {
  await local?.close();
}
