# 2. REST for sync, GraphQL for reading

Recorded 2026-12-23. Status: in use.

## Situation

The API has two very different jobs. Sync moves batches of the caller's own rows and must be exact about retries. The feed and the dashboard read small pieces of many people's data, and every screen wants a different shape.

## Decision

Sync is two REST endpoints, `POST /sync/push` and `GET /sync/pull`, validated with zod schemas that the client imports too. Reading for the feed and the dashboard goes through GraphQL (Yoga and Pothos), with a DataLoader per request and keyset pagination.

## Why not one of them for everything

- Sync through GraphQL would hide what matters in it. A batch is either applied or not, a retry must be recognised by its id, and the client reacts to plain status codes: 400 means split the batch, 403 means stop pushing.
- The feed through REST means either one endpoint per screen or several round trips per card.

## What it costs

- Two styles to document, test and protect. GraphQL needs limits REST does not: depth, cost and alias limits are set, and introspection stays on only because the schema is public anyway.
- Two ways to get types to the client. Sync shares zod schemas; GraphQL queries are typed by hand in the clients, since generating them was not worth a build step for a dozen queries.
