# 4. Ids are made on the client, and derived where two devices must agree

Recorded 2026-12-23. Status: in use.

## Situation

A workout logged offline needs an id before the server has heard of it. And two cases need more than a random id: the same Hevy export imported on two phones should become one history, and the demo history shown on a phone should be the history the demo account has on the server.

## Decision

- Ordinary rows get a random UUID on the device that creates them.
- Imported workouts get a UUIDv5 from their start time and title, inside a random namespace the server keeps per account. Two phones of one account derive the same ids, so the imports merge. Another account cannot work the ids out.
- Demo rows get ids derived from the week and the routine, in a fixed range that starts with `de300000-`. A server with a demo account refuses rows in that range from every other account.

## Why the server checks ownership anyway

An id made by a client is a claim, not a fact. On every write the server compares the stored row's owner with the caller, and a row that belongs to someone else is skipped. The first writer owns an id, which is why predictable ids need the two protections above: a namespace nobody else knows, or a range nobody else may write to.

## What it costs

The reserved range is a special case in the push path, and a rule to remember: a derived id is safe only if nobody else can write it first.
