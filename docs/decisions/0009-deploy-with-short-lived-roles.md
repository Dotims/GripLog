# 9. GitHub deploys with short-lived roles, not stored keys

Recorded 2026-12-23. Status: in use.

## Situation

A deploy job needs to act in the AWS account. An access key saved as a GitHub secret works, and it keeps working for whoever copies it, from anywhere, until someone remembers to rotate it.

## Decision

GitHub signs a token for each job, and AWS trades it for credentials that last an hour (OpenID Connect). No AWS key exists outside AWS.

There are two roles, and each trusts one kind of job:

- **Deploy** can be taken only by a job in the `production` environment of this repository, and that environment accepts the `main` branch only.
- **Seed**, for the nightly refresh of the demo data, can be taken by jobs on `main`. It can read the stack's outputs and one secret, and cannot change anything.

A pull request or a fork gets neither. The workflows skip themselves when the role variables are not set, so a fork's CI stays green.

## The weak spot

The deploy role steps into the roles `cdk bootstrap` created, and by default those can create anything in the account. So whoever can push to `main` can, through a change to the infrastructure code, do anything in that account. Two things keep this acceptable here: the demo has an AWS account of its own, and `main` only moves after CI passes. In a shared account the bootstrap should be given a narrower policy.

## What it costs

A one-time setup of two repository variables and one environment, written down in `infra/README.md`.
