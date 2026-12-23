# 6. One domain in front of everything

Recorded 2026-12-23. Status: in use.

## Situation

The hosted demo has three parts a browser talks to: the web dashboard, the API and the phone app built for the browser. On three domains they would need CORS, and the session cookie would be a third-party cookie, which Safari and Firefox block.

## Decision

One CloudFront distribution serves all three and routes by path. `/api/*`, `/graphql`, `/sync/*` and `/public/*` go to the API, `/app/*` to the phone app's files in S3, the rest to the web dashboard.

- The session cookie is first-party everywhere, with `SameSite=Lax`.
- The browser never sends a preflight request.
- The phone app's build takes `/` as its API address and works behind any domain, so a custom domain later needs no rebuild.
- SQLite in the browser needs cross-origin isolation. Those headers are set for `/app/*` only, where they are needed, and do not restrict the dashboard.

CloudFront adds a secret header to what it forwards, and the servers refuse requests without it. The address of the API Gateway is public, but it only answers the CDN.

## What it costs

- Every request to the API passes two AWS services before the code runs. That adds a few milliseconds and a second place where a timeout or a size limit can apply.
- The CDN must never cache an answer of the API. Those paths use the managed policy that turns caching off, and a unit test of the template checks it.
- The visitor's address arrives in a header the CDN sets. The API reads the address from that header only when it is told to, since anyone can send such a header to a server that is reachable directly.
