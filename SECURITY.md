# Security

## Reporting a problem

Please report it privately: open the repository's **Security** tab and choose **Report a
vulnerability**. I read every report and answer within a few days. Please do not open a public
issue for something that could put accounts or data at risk.

## What the API does to protect itself

- **Rate limits.** Every caller gets 300 requests a minute per address, and a signed-in user 120 a
  minute on GraphQL and sync. Sign-in allows 5 tries a minute and sign-up 10 an hour per address.
  A refused request gets `429` with `Retry-After`.
- **GraphQL limits.** Queries deeper than 8 levels, with more than 10 aliases, over 1 000 tokens or
  above a cost of 5 000 are rejected before any resolver runs. Request bodies stop at 100 kB.
- **Response headers.** `Strict-Transport-Security`, `X-Content-Type-Options`, `X-Frame-Options`,
  a locked-down `Content-Security-Policy` and the rest of Hono's secure headers on every response.
- **Origin check.** In the hosted deployment the API answers only requests that carry a secret the
  CDN adds, so the cache and the limits cannot be bypassed by calling the origin directly.
- **Shared demo account.** It can sign in, read, like and follow. It cannot push data or change its
  own password, name or email, so one visitor cannot lock out or deface the demo for the next.
- **Sign-up cap.** The public deployment accepts a limited number of new accounts a day.
- **Dependencies and code.** Dependabot opens weekly update pull requests and CodeQL scans every
  push with the extended security queries.

The limits live in `apps/api/src/app.ts` and `apps/api/src/graphql/yoga.ts`, and the tests in
`apps/api/test/security.test.ts` hold them in place.
