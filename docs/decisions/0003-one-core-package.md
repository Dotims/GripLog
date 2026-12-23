# 3. One package for the training rules and the contracts

Recorded 2026-12-23. Status: in use.

## Situation

The same numbers appear in four programs: the phone app, the API, the web dashboard and the MCP server. An estimated one-rep max that differs between the phone and the web by half a kilo looks like a bug, because it is one.

## Decision

`@griplog/core` is a plain TypeScript package with no React and no database in it. It holds the training rules (1RM estimates, records, progression, goals, streaks), the Hevy importer, the generator of the demo history and the zod contracts of the sync API. Everything else imports it.

## What it costs

- The package has to run everywhere: Node, Hermes on the phone, the browser. No Node built-ins, no dependencies that assume a platform. The id generator of the demo history, for example, hashes with plain arithmetic instead of `node:crypto`.
- A change to a contract is a change for four programs at once. That is the point, and the type checker shows every place, but an old app version in someone's pocket does not update itself. New contract fields therefore get defaults in the schema, so an older app still pushes valid changes.

## What I would not put there

Anything that formats for a screen. Dates and units are formatted by each client; the core returns numbers.
