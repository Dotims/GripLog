# Changelog

What changed for someone who uses or runs GripLog. Releases are tagged `vX.Y.Z`; a tag builds the Android APK and attaches it to the GitHub release.

## Unreleased

### Added

- **The phone app runs in a browser.** SQLite is compiled to WebAssembly, and a demo build opens with a year of generated training: 198 workouts, a streak, records and a bench press closing in on 100 kg. A visitor on a browser that cannot run it is told so instead of watching a loading text. On a desktop screen it is shown at phone size, in a frame.
- **The phone app on GitHub Pages**, without a server or an account: [dotims.github.io/GripLog](https://dotims.github.io/GripLog/). A service worker adds the headers SQLite needs, and a browser check has to pass before a build is published. It needs Chrome, Edge or Firefox.
- **A demo account.** One shared account that every visitor enters with one tap and no password. The server treats it as read-only, and a nightly job puts its data back.
- **Deployment to AWS as code** in `infra/`: the API as a container on Lambda, Postgres on RDS, the browser build on S3, CloudFront in front on one domain. One command creates everything, and GitHub Actions deploys each green push to `main` with short-lived roles.
- **Alarms**: CloudWatch writes an e-mail when a server keeps failing, the gateway answers with server errors or the database runs low, next to the budget alarm.
- **The API as a container.** `docker compose up --build` runs it next to Postgres from the image that is deployed.
- **An Android APK built in CI** with Gradle. A version tag signs it with a private key and attaches it to the release.
- **Public pages on the web**: a profile at `/u/<handle>` and a workout at `/w/<id>`, rendered on the server, private until the owner publishes them.
- **A landing page** at the web app's root for signed-out visitors: what the project is, a demo button, and the phone app running live in a frame.
- **A training overview** on the dashboard's home: this week against the last one, the streak, a map of training days and the best lifts.
- **Progress charts with axes**, a reading under the pointer or the arrow keys, and marks on the sessions that set a record.
- **Lighthouse budgets in CI** for the landing page, sign-in and a public profile.
- **Storybook for the web components**, with a CI check that every story renders and passes axe.
- **Decision records** in `docs/decisions/`.
- **An accessibility walk in CI for the phone app**: axe checks 17 screens of the browser build against WCAG 2.2 levels A and AA. It runs on pull requests too.
- **The loaded bar and trend lines** in the phone app. Barbell lifts get a drawing of the bar with the plates of one side, for the set about to be done and for the suggested next weight. In the exercise library a small line beside each exercise shows its last 12 sessions.

### Changed

- **A new logo.** Four strokes and one across: a tally of five, drawn as a closed fist. It replaces the red ring in the phone app, on the web and in link previews. While the app opens in a browser the strokes are counted, and the thumb closes over them once the app is there. Rest notifications on Android use it as their icon.
- **The phone app's look.** The accent colour marks the main action of a screen and the one current thing, where it used to do 8 jobs. Sections sit on the background instead of in cards, confirmations are a sheet inside the app instead of the system alert, and a routine exercise reads as one sentence.
- **The recording and the screenshots** in the README are new, taken from the browser build on the demo's sample data.
- The web app is rewritten in Next.js with Tailwind: the dashboard as before, plus server-rendered public pages, component tests and a Playwright suite with accessibility checks.
- Demo athletes have half a year of history instead of a few sessions, so their public pages and the Friends feed look lived in.
- Sync keeps reading from an account that takes no uploads, and says that what you log stays on the device.
- The app's API address may be a path, so one browser build works behind any domain.
- Saving a large import and seeding the exercise catalogue write in batches, which the browser build needs to stay responsive.

### Security

- Rate limits at the gateway, in the server per address and per account, and for sign-in attempts in the database, shared by every running copy.
- GraphQL limits on depth, cost and aliases; request size limits; a daily cap on new accounts.
- Security headers on every response, and an API that answers only through its CDN when deployed.
- Migrations take a lock, so several servers starting at once queue instead of racing.
- Dependabot, CodeQL and a security policy.
- CI runs the API and web images under the AWS Lambda runtime emulator on a read-only filesystem before anything is deployed.
- The demo account cannot follow anyone and finds only the seeded athletes, so one visitor cannot put a stranger's content in front of the next.
- Each AWS role trusts one workflow file on `main`, not the repository.

### Fixed

- **The browser demo opens in more than one tab.** Every tab after the first ended on "Database error: Invalid VFS state", because one tab at a time can hold the database file. The others now keep their log in memory, until they are closed.
- SQLite calls in the browser are limited by the clock instead of by a loop count, which gave up too early on a busy machine.
- **What a screen reader gets from the phone app.** Ticked, selected, disabled and busy states now reach it in the browser, pictures that only repeat a name are skipped and text fields have labels. A routine row is no longer a button with a button inside, and buttons take their names from the text they show.
