# 9. GitHub deploys with short-lived roles, not stored keys

Recorded 2026-12-23. Status: in use.

## Situation

A deploy job needs to act in the AWS account. An access key saved as a GitHub secret works, and it keeps working for whoever copies it, from anywhere, until someone remembers to rotate it.

## Decision

GitHub signs a token for each job, and AWS trades it for credentials that last an hour (OpenID Connect). No AWS key exists outside AWS.

There are two roles, and each trusts one job:

- **Deploy** can be taken only by the job of `deploy.yml` as that file is on `main`, running in the `production` environment.
- **Seed**, for the nightly refresh of the demo data, can be taken only by the job of `demo-data.yml` as that file is on `main`. It can read the stack's outputs and one secret, and cannot change anything.

By default the identity GitHub presents names the repository and the branch or environment, but not the workflow. That leaves two gaps. A branch can edit its own copy of a workflow, so a check written inside the file protects nothing, and the only thing between another branch and production would be a setting of the GitHub environment. And two jobs on `main` would look the same to AWS, so code running in the nightly job could ask for the deploy role. The repository is therefore set up to put the workflow file and the branch it was read from into the identity, and each role's trust policy equals one such identity exactly. Without that setup AWS refuses both jobs, so a forgotten step fails closed.

A pull request or a fork gets neither role. The workflows skip themselves when the role variables are not set, so a fork's CI stays green.

## The weak spot

The deploy role steps into the roles `cdk bootstrap` created, and by default those can create anything in the account. So whoever can push to `main` can, through a change to the infrastructure code, do anything in that account. Two things keep this acceptable here: the demo has an AWS account of its own, and `main` only moves after CI passes. In a shared account the bootstrap should be given a narrower policy.

## What it costs

A one-time setup of the identity format, two repository variables and one environment, written down in `infra/README.md`. Renaming a workflow file means redeploying the roles.
