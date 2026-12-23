# Changelog

What changed for someone who uses or runs GripLog. Releases are tagged `vX.Y.Z`; a tag builds the Android APK and attaches it to the GitHub release.

## Unreleased

### Added

- **The phone app runs in a browser.** SQLite is compiled to WebAssembly, and a demo build opens with a year of generated training: 198 workouts, a streak, records and a bench press closing in on 100 kg. A visitor on a browser that cannot run it is told so instead of watching a loading text.
- **A demo account.** One shared account that every visitor enters with one tap and no password. The server treats it as read-only, and a nightly job puts its data back.
- **Deployment to AWS as code** in `infra/`: the API as a container on Lambda, Postgres on RDS, the browser build on S3, CloudFront in front on one domain. One command creates everything, and GitHub Actions deploys each green push to `main` with short-lived roles.
- **The API as a container.** `docker compose up --build` runs it next to Postgres from the image that is deployed.
- **An Android APK built in CI** with Gradle, attached to tagged releases.
- **Decision records** in `docs/decisions/`.

### Changed

- Demo athletes have half a year of history instead of a few sessions, so their public pages and the Friends feed look lived in.
- Sync keeps reading from an account that takes no uploads, and says that what you log stays on the device.
- The app's API address may be a path, so one browser build works behind any domain.
- Saving a large import and seeding the exercise catalogue write in batches, which the browser build needs to stay responsive.

### Security

- Rate limits at the gateway, in the server per address and per account, and for sign-in attempts in the database, shared by every running copy.
- GraphQL limits on depth, cost and aliases; request size limits; a daily cap on new accounts.
- Security headers on every response, and a server that answers only through its CDN when deployed.
- Migrations take a lock, so several servers starting at once queue instead of racing.
- Dependabot, CodeQL and a security policy.
- CI runs the API image under the AWS Lambda runtime emulator on a read-only filesystem before anything is deployed.

### Fixed

- SQLite calls in the browser are limited by the clock instead of by a loop count, which gave up too early on a busy machine.
