# 5. The demo is one shared account that nobody can change

Recorded 2026-12-23. Status: in use.

## Situation

Someone who opens the project should see a year of training within seconds, without signing up. The API behind it is public, so whatever lets a visitor in also lets a script in.

## Options

1. A fresh account per visitor, filled with sample data. Every visit writes about 4 000 rows, and a loop of visits fills the database.
2. A shared account with a password printed on the page. The first visitor changes the password, or the history.
3. A shared account the server treats as read-only.

## Decision

The third. `DEMO_EMAIL` names the account, and from then on the server refuses its writes with a `READ_ONLY` code: sync pushes, GraphQL mutations apart from likes, and every account endpoint that could change it or show one visitor another visitor's session. `POST /api/auth/sign-in/demo` starts a one-day session with no password at all, so there is no secret to leak or change. Sessions of the demo account store no address and no browser name.

The data is written by a seeder that goes through the public API like any client and carries a token from the secrets store. A nightly job runs it again, which moves the history forward to today and removes what visitors left behind.

## What it costs

- A second kind of account in the code. The checks live in one guard and one flag on the GraphQL context, and tests cover each refused path.
- The phone app has to cope with an account that takes no uploads. It keeps pulling, stops pushing, and says that what you log stays on the device.
- A like by one visitor is visible to the next until the nightly refresh. Following is closed for that reason: a like shows a heart, a follow would show a stranger's workouts. The demo account is also shown nobody in search and suggestions, so the only names a visitor meets are the seeded ones.
