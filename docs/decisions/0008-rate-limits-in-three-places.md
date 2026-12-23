# 8. Rate limits in three places

Recorded 2026-12-23. Status: in use.

## Situation

A public API with password sign-in will be scanned and guessed at. The usual answer is a counter in Redis or a web application firewall. Both cost more a month than the rest of the demo together.

## Decision

Three layers, each doing what it can do for free.

1. **API Gateway** throttles the whole API to 25 requests a second, and sign-in and sign-up to 5. This is the only truly global limit: it holds no matter how many copies of the API run. It does not tell callers apart.
2. **The API** counts per address (300 a minute) and per account (120 a minute on sync and GraphQL) in memory. This is per running copy, so with three copies an address gets up to three times the allowance. It is there to stop one noisy client, not a distributed attack.
3. **Better Auth** counts sign-in attempts per address in a database table, shared by every copy. Password guessing is the one place where "three times the allowance" is not acceptable, so this is the one counter worth a database write per attempt.

GraphQL has limits of its own on depth, cost and aliases, request bodies are capped, and new accounts are capped per day.

## What it costs

- Three places to look when a request is refused. Each answers 429, with a `Retry-After` where the layer knows it.
- A database write on every sign-in attempt.
- The gateway limit is shared: one flood slows everyone down. For a demo that is the right failure. It gets slow; it does not get expensive.

## What would change this

Real users. Then the per-address counters move to Redis or to the firewall, and the gateway limit goes up.
