# 1. The phone's SQLite is the source of truth, and changes leave through an outbox

Recorded 2026-12-23. Status: in use.

## Situation

A gym is where a phone has no signal: basements, thick walls, a crowded network. A set has to be saved the moment it is ticked, and an account has to stay optional.

## Decision

Every screen reads and writes the local SQLite database and nothing else. The server is a place the data is copied to.

Each local write puts the changed aggregate (a whole workout, a whole routine) into an outbox table in the same transaction. A sync loop sends the outbox in batches and pulls what other devices wrote. Conflicts are settled by last write wins on `updatedAt`, per aggregate.

## What it costs

- Two schemas and two sets of migrations to keep in step, SQLite on the phone and Postgres on the server.
- Last write wins loses an edit when two devices change the same workout while both are offline. I accepted that: one person rarely edits one workout on two phones at once, and merging sets field by field would need a history of operations instead of rows.
- Sending whole aggregates is wasteful for a one-digit correction, but it keeps a workout consistent: a set never arrives without its exercise.

## What would change this

Shared editing, such as a coach changing an athlete's routine while the athlete trains. That needs per-field merging or a CRDT, not a newer timestamp.
