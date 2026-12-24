<div align="center">

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/brand/mark-on-light.svg" />
  <img src="docs/brand/mark.svg" width="116" alt="GripLog logo: four fingers and a thumb, a closed fist that is also a tally of five" />
</picture>

# GripLog

Offline-first workout tracker for iOS and Android, with a sync API, a social feed, a web dashboard and an MCP server for AI assistants.

[![CI](https://github.com/Dotims/GripLog/actions/workflows/ci.yml/badge.svg)](https://github.com/Dotims/GripLog/actions/workflows/ci.yml)
[![E2E](https://github.com/Dotims/GripLog/actions/workflows/e2e.yml/badge.svg)](https://github.com/Dotims/GripLog/actions/workflows/e2e.yml)
[![Lighthouse](https://github.com/Dotims/GripLog/actions/workflows/lighthouse.yml/badge.svg)](https://github.com/Dotims/GripLog/actions/workflows/lighthouse.yml)
[![Android build](https://github.com/Dotims/GripLog/actions/workflows/android.yml/badge.svg)](https://github.com/Dotims/GripLog/actions/workflows/android.yml)
[![Pages](https://github.com/Dotims/GripLog/actions/workflows/pages.yml/badge.svg)](https://github.com/Dotims/GripLog/actions/workflows/pages.yml)
![Expo SDK 57](https://img.shields.io/badge/Expo-SDK%2057-000020?logo=expo)
![React Native 0.86](https://img.shields.io/badge/React%20Native-0.86-61dafb?logo=react)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
[![License: MIT](https://img.shields.io/badge/License-MIT-ff3b47.svg)](LICENSE)

<img src="docs/media/demo.gif" width="360" alt="The GripLog phone app on the sample data of the live demo: the week and the volume chart on the home screen, the profile with a lift goal, a routine started, sets logged with the rest timer running, and the summary with a new record" />

</div>

**Try it:** [the full demo on AWS](https://d2yuebd438ko7z.cloudfront.net) has a landing page, the web dashboard and the phone app in your browser, with nothing to install and no account to create. The phone app alone is also on [GitHub Pages](https://dotims.github.io/GripLog/).

I log my own gym sessions in GripLog; it started as a replacement for Hevy. The app keeps everything in SQLite on the phone and works with no signal. An account adds sync through a Hono and Postgres API, a feed of friends' workouts over GraphQL and a web dashboard with progress charts. There is also an MCP server, so an assistant such as Claude can answer questions about your training using numbers from the same tested code the app runs.

The recording and the screenshots come from the browser build, on the sample year the live demo opens on. My own log in the app is 163 workouts and about 3 250 sets, imported from a Hevy export.

<p align="center">
  <img src="docs/media/screens.png" alt="Home with the week and the volume of the last 8 weeks, the profile with the training map cover and a lift goal ring, an active workout with the rest timer, and the summary of a finished workout with a new record and its muscle map" />
</p>

## Features

### Logging, offline

- Sets with weight, reps and RPE, marked as normal, warm-up, drop or failure. Bodyweight exercises take reps only, timed ones (plank, carries) a time, cardio a distance and a time.
- A "previous" column with last time's numbers; ticking an empty set copies them in.
- A rest timer that survives the app being killed. On a locked phone a local notification says when rest is over.
- A library of 400+ exercises with animated demos, muscle filters, search and custom exercises. The lifts you do most often come first.
- Routines with a target per set: weight and reps, a rep range such as 8-12, or a time.
- Supersets in routines and during a workout. The rest timer starts after the last exercise of each round.
- Swipe a set to the left to delete it.
- Repeat a past workout or save it as a routine.
- Personal records (heaviest weight, estimated 1RM, best set volume, most reps), recomputed after every save, edit and delete.
- A front and back body map of the muscles each workout trained, also used as its thumbnail.
- Photos on workouts, from the camera or the library. They stay on the phone and fill the profile cover; without photos the cover shows the days you trained.
- A suggestion for the next session of each lift: double progression, and a 10 % deload after three sessions without a new best estimated 1RM.
- A drawing of the loaded barbell with the plates per side, and in the library a trend line of the last 12 sessions beside each exercise.
- Import of a Hevy CSV export with a review step. Running it again skips the workouts that are already there.
- Sounds, which can be turned off: a tick per set, a bell when rest is over and a chime when a workout is saved.

### Goals

- A weekly goal, for example three workouts, and a streak of weeks that met it. Every four weeks on goal earn a freeze that covers one missed week.
- A lift goal such as a 100 kg bench. A ring shows the best estimated 1RM of the last twelve weeks against the target, and a least-squares trend over the same weeks gives the expected date.
- A summary after each workout with the week so far, the muscles trained and any new records.

### With an account

- Background sync between devices. While you train, the phone stays the source of truth.
- Find friends by name or in the suggestions, follow them and like their workouts in the Friends feed.
- A web app: a dashboard with this week against the last one, a map of training days, best lifts, the feed and a progress chart for every exercise. Public pages for a profile and a single workout open without an account.
- An MCP server, so Claude or another MCP client can answer "how is my bench going?" from your history.

## How it works

```mermaid
flowchart LR
  subgraph Phone["Expo app (iOS / Android)"]
    UI[Screens] --> Z[Zustand<br/>active workout]
    UI --> Q[TanStack Query<br/>server state]
    UI --> L[Live queries]
    L --> DB[(SQLite + Drizzle)]
    DB --> OB[Outbox]
  end
  subgraph Server["API (Hono, Node)"]
    REST["REST /sync"]
    GQL["GraphQL /graphql<br/>Yoga + Pothos"]
    AUTH[Better Auth]
    PG[(PostgreSQL + Drizzle)]
    REST --> PG
    GQL --> PG
  end
  OB -- "push / pull" --> REST
  Q -- feed, likes --> GQL
  WEB["Web app<br/>Next.js, server-rendered"] --> GQL
  WEB -- public pages --> REST
  MCP["MCP coach"] -- bearer token --> GQL
  CORE["@griplog/core<br/>training rules, Hevy import,<br/>sync contract (zod)"]
  CORE -.-> Phone
  CORE -.-> Server
  CORE -.-> WEB
  CORE -.-> MCP
```

The training rules (1RM estimates, progression, records, goals), the Hevy parser and the sync contract live in `@griplog/core`, a plain TypeScript package. The app, the API, the web dashboard and the MCP server all import it, so they compute the same numbers.

### Transactions

- Saving a workout is one SQLite transaction: the workout, its exercises and sets, the recomputed records and the outbox entry. A test breaks a foreign key halfway through and checks that nothing was written.
- Every local write adds its aggregate to an outbox table in the same transaction, so a change cannot be saved without being queued for upload.
- A pulled page and the sync cursor are committed together. After a crash in the middle of a sync, the app fetches the same page again.
- On the server a push is one Postgres transaction under a per-user advisory lock. Version numbers follow commit order, so an incremental pull never misses a row.

### Sync

- Every change carries an id that the server records. A retry of a change that already landed comes back as skipped, not as a second write.
- Conflicts resolve by last write wins on `updatedAt`. A guessed id cannot overwrite another user's row, and a test checks it.
- The client validates each payload with the server's zod schema. A change the server will never accept is parked with a reason so the rest of the queue keeps moving (my Hevy export has a 2 505 kg curl). When the server rejects a batch, the client splits it in halves until the bad change is alone.
- Pulls are paged per entity type, with a cursor that can hold back but never skips a row.
- Imported workouts get UUIDv5 ids from their start time and title, in a random namespace the server keeps for each account. The same Hevy file imported on two phones merges on sync instead of doubling, and no other account can predict those ids.
- New contract fields (superset numbers, rep ranges, timed targets) have defaults in the schema, so an older app version still pushes valid changes.

### REST and GraphQL

- Sync is REST: `POST /sync/push` and `GET /sync/pull`, with plain status codes and zod validation.
- The feed and the dashboard use GraphQL, so a client gets the fields a card shows in one request. Per-request DataLoaders batch the authors, sets and likes, so the feed does not run a query per card, and pages use a keyset on `(startedAt, id)` instead of `OFFSET`.

### State

| State                                 | Tool                                | Why                                                                                                 |
| ------------------------------------- | ----------------------------------- | --------------------------------------------------------------------------------------------------- |
| The running workout                   | Zustand, persisted to SQLite        | Changes on every keystroke; each set row subscribes to its own slice, so typing re-renders one row. |
| Database handle, session, preferences | React Context                       | Global, read everywhere, changes rarely.                                                            |
| Local tables                          | `useSyncExternalStore` live queries | The first render already has data, and a transaction triggers one re-read instead of one per row.   |
| Server data (feed, likes, search)     | TanStack Query                      | Caching, infinite pages, optimistic likes with rollback.                                            |

### Tests and CI

- Vitest covers the core rules, the Hevy importer, the API and the MCP server. The API tests run against a real Postgres (a service container in CI) and cover idempotency, last write wins, ownership, rollback and pagination.
- Jest and React Native Testing Library cover the repositories (real migrations on sql.js), the Zustand stores, the sync engine and components.
- Maestro flows in `apps/mobile/e2e` log a workout and create a routine. The Android workflow runs them on an emulator, against the APK it has just built.
- The web app has component tests (Vitest, Testing Library) and a Playwright suite that runs the production build against a real API and database, with axe checks for WCAG 2.2 AA at desktop and phone widths.
- The phone app's browser build is walked with axe on 17 screens in CI as well, from the home screen to a finished workout, for WCAG 2.2 AA.
- The web components have Storybook stories with fixed data: the feed card, the sets table, the chart, the heat map, best lifts, and the loading, empty and error states. CI builds Storybook and opens every story in a browser, where it has to render without an error and pass the same axe rules.
- A Lighthouse workflow loads the landing page, the sign-in page and a public profile of a seeded production build three times each, as a phone on slow 4G. It fails under 100 for accessibility or 75 for performance, on a largest paint after 2.5 s or a layout shift over 0.1. Measured on the GitHub runner on 23 December 2026: performance 99, 100 and 100, accessibility 100 on all three, largest paint within 0.92 s, no layout shift.
- GitHub Actions runs format, lint, typecheck and every test suite on each push and pull request.
- A second CI job builds the container images of the API and the web app with `docker compose`, signs up and reads through the running containers. Then it runs the same images under the AWS Lambda runtime emulator, on a read-only filesystem, and sends them the events API Gateway sends. The images that get deployed are the images that were tested, in the way they will run.
- The AWS infrastructure is code too, and its templates are unit-tested without an AWS account: what the CDN may cache, which paths reach the API, what each deploy role is allowed to do.
- The Pages workflow (`.github/workflows/pages.yml`) builds the phone app for a plain file host and publishes it only after a browser check passes. [How it works](#deployment).
- Another workflow builds an installable Android APK with Gradle, without a build service. A version tag signs it with a private key in a separate job and attaches it to the release. [How the two builds differ](docs/android-release.md).

### Security

The API is meant to be reachable by anyone, so it is built to be scanned and guessed at.

- Rate limits in three places: the gateway caps the whole API, the server counts per address and per account, and sign-in attempts are counted in the database so the count holds across every running copy. [Why three](docs/decisions/0008-rate-limits-in-three-places.md).
- GraphQL has limits on depth, cost and aliases. Request bodies are capped, and new accounts are capped per day.
- Every write checks who owns the row. An id made up by a client cannot overwrite someone else's data, and tests try.
- The demo is one shared account that the server treats as read-only, entered with one request and no password, so there is nothing to leak or to change. [How it works](docs/decisions/0005-shared-read-only-demo-account.md).
- The deployed API answers only through its CDN, and GitHub deploys with short-lived roles instead of stored keys.
- Dependabot and CodeQL watch the dependencies and the code. To report a problem, see [SECURITY.md](SECURITY.md).

### Deployment

The hosted demo is at [d2yuebd438ko7z.cloudfront.net](https://d2yuebd438ko7z.cloudfront.net). `infra/` describes it as AWS CDK code: the API and the web app as containers on Lambda, Postgres on RDS in a private network, the phone app's browser build on S3, and CloudFront in front of all of it on one domain. A push to `main` that passes CI is deployed by GitHub Actions, and a nightly job puts the demo data back. CloudWatch alarms write an e-mail when a server keeps failing, when the gateway answers with server errors, or when the database runs low on disk or connections, and a budget alarm watches the bill. [infra/README.md](infra/README.md) has the setup, the cost and the options.

The phone app's browser build is also published at [dotims.github.io/GripLog](https://dotims.github.io/GripLog/) on GitHub Pages, with no server behind it: the web dashboard and the API are not part of it. SQLite in the browser needs a cross-origin isolated page and a file host cannot send the two headers for that, so a small service worker, [`isolate.js`](apps/mobile/public/isolate.js), adds them and the page loads once more through it. It needs Chrome, Edge or Firefox. On a push to `main` that touches the app, [`pages.yml`](.github/workflows/pages.yml) builds it and opens it in headless Chromium at phone and desktop size, from a stand-in file host. It is published only if it isolates itself, opens the database, shows the sample training and asks no server for anything. To do the same locally, run `npm run export:pages -w @griplog/mobile` and then `npm run check:pages -w @griplog/mobile`.

The choices behind this and the rest of the project are written down as short [decision records](docs/decisions/README.md).

## Tech stack

| Area       | Stack                                                                                                                                                       |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mobile     | Expo SDK 57, React Native 0.86, React 19.2 with the React Compiler, Expo Router (typed routes), Reanimated 4, Gesture Handler, react-native-svg             |
| Local data | expo-sqlite, Drizzle ORM and migrations, expo-secure-store                                                                                                  |
| State      | Zustand, React Context, TanStack Query                                                                                                                      |
| API        | Hono, Better Auth, Drizzle on PostgreSQL 17, zod, GraphQL Yoga, Pothos, DataLoader                                                                          |
| Web        | Next.js 16 (App Router, Server Components, cached public pages), React 19, Tailwind CSS 4, TanStack Query                                                   |
| AI coach   | Model Context Protocol TypeScript SDK                                                                                                                       |
| Cloud      | AWS CDK (TypeScript): Lambda containers, API Gateway, CloudFront, S3, RDS, Secrets Manager; Docker; GitHub Actions with OIDC                                |
| Quality    | TypeScript strict, ESLint, Prettier, Vitest, Jest, Testing Library, Playwright with axe, Storybook, Lighthouse, Maestro, GitHub Actions, Dependabot, CodeQL |

## Repository layout

```
apps/
  mobile/      Expo app: screens, SQLite data layer, sync engine
  api/         Hono server: auth, REST sync, GraphQL
  web/         Next.js app: dashboard and public pages
  mcp/         MCP server for AI assistants
packages/
  core/        Training rules, Hevy importer, sync contract (zod)
  catalogue/   Exercise catalogue shared by the app and the API
infra/         AWS infrastructure as CDK code, with its deploy scripts
docs/
  brand/       The logo as vector files; apps/mobile/scripts/icons.mjs draws the icons from them
  decisions/   Short records of the choices that shaped the project
```

## Getting started

You need Node 22+ and Docker.

### API

```bash
npm install
docker compose up -d postgres             # Postgres on localhost:5440
cp apps/api/.env.example apps/api/.env    # set BETTER_AUTH_SECRET
npm run dev -w @griplog/api               # API on http://localhost:3000
npm run db:seed-demo -w @griplog/api      # optional: a demo account with a year of training, and three athletes it follows
```

Or everything in containers, built from the Dockerfiles that are deployed:

```bash
docker compose up --build                 # Postgres, the API on :3000, the web app on http://localhost:3001
```

### Mobile

Install Expo Go (SDK 57) on your phone, then:

```bash
cp apps/mobile/.env.example apps/mobile/.env   # EXPO_PUBLIC_API_URL=http://<your LAN IP>:3000
npm run mobile                                  # scan the QR code with the camera
```

The app also runs in a browser, with SQLite compiled to WebAssembly. `EXPO_PUBLIC_DEMO=1 npm run web -w @griplog/mobile` opens it with a year of generated training, which is what the hosted demo shows. It needs Chrome, Edge or Firefox; Safari cannot run it yet. In a window wider than a phone the app shows itself at phone size, in a frame, instead of stretching across the screen.

The app works without the API; an account only adds sync and the social feed. To bring your history over, export your workouts from Hevy (Profile, Settings, Export & Import Data, Export Workouts) and open Import from Hevy in the app.

### Web app

```bash
npm run dev -w @griplog/web     # http://localhost:3001, forwards /api/auth, /graphql, /sync and /public to the API
npm run storybook -w @griplog/web   # the components on their own, on http://localhost:6006
```

Three parts. Signed out, `/` is a landing page: what the project is, how it is built, and the phone app itself running in a frame once the visitor starts it. The demo button on it opens the shared read-only account.

The dashboard is for signed-in athletes. Home compares this week with the last one, shows the streak, a map of training days and the best lifts, and under them the feed of the people you follow. Progress has a chart for every exercise (estimated 1RM, top weight or volume) with the sessions that set a record marked, and a suggestion for the next session. It talks to the API over GraphQL, and anyone without a session is sent to the sign-in page.

The public pages are rendered on the server and need no account: `/u/<handle>` shows a profile with a training heatmap and best lifts, `/w/<id>` one workout. A profile stays private until its owner picks a handle and publishes it in Settings. Each public page has its own title, description and a generated preview image with the real numbers.

The browser talks to one origin only. Configuration is read when the server starts, so one build runs anywhere: `API_URL`, `SITE_URL`, and `PHONE_APP_PATH` where the phone app's browser build is served next to the site (without it the landing page keeps a still image).

<p align="center">
  <img src="docs/media/web-home.png" alt="Web dashboard, home: this week against last week, a 30-week streak, a map of training days and the five best lifts" />
</p>
<p align="center">
  <img src="docs/media/web-progress.png" alt="Web dashboard, progress: an estimated 1RM chart with axes and record marks, and the suggestion for the next session" />
</p>

### MCP server

Create a token and register the server with your MCP client, for example Claude Code (run from the repository root):

```bash
npm run token -w @griplog/mcp -- you@example.com your-password
claude mcp add griplog -e GRIPLOG_TOKEN=<token> -e GRIPLOG_API_URL=http://localhost:3000 \
  -- npx tsx apps/mcp/src/index.ts
```

Then ask "review my last four weeks" or use the `review_my_training` prompt. Tools: `list_exercises`, `exercise_progress`, `recent_workouts`, `get_workout`, `training_overview`.

## Checks

```bash
npm run format:check
npm run lint
npm run typecheck
npm test            # API tests expect the Postgres from docker compose
```

## Not done yet

- A store release and an iOS Live Activity for the rest timer
- Coach chat inside the app, on top of the MCP tools

## Credits

- Exercise data and photos: [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (public domain).
- Exercise animations: [ExerciseDB](https://github.com/ExerciseDB/exercisedb-api), © [Gym visual](https://gymvisual.com/). The app streams them from the ExerciseDB CDN and the repository does not store them; `packages/catalogue/data/animations.json` holds only the matched ids, built by `npm run animations -w @griplog/catalogue`.
- Font: [Onest](https://fonts.google.com/specimen/Onest) (SIL Open Font License).
- Body map: [react-native-body-highlighter](https://github.com/HichamELBSI/react-native-body-highlighter) (MIT).

## License

[MIT](LICENSE) © Radosław Marek
