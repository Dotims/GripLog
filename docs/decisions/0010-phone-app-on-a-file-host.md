# 10. The phone app is also published on a file host, without a server

Recorded 2026-12-23. Status: in use.

## Situation

A live demo should cost nothing to run and need no account. A plain file host such as GitHub Pages does that, but it cannot send response headers of the app's choosing. The app keeps its data in SQLite compiled to WebAssembly, which needs shared memory, and a browser allows that only on a cross-origin isolated page.

## Options

1. A host that can set headers, such as the AWS deployment in `infra/`. It stays the full demo, with the web dashboard and the API, and it is not free the way a file host is.
2. The third-party `coi-serviceworker` script. About 30 lines of my own are easier to read and audit.
3. `Cross-Origin-Embedder-Policy: require-corp`. Not possible while exercise pictures come from a site that sends no `Cross-Origin-Resource-Policy` header.
4. A small service worker of my own that adds the headers.

## Decision

The fourth, on GitHub Pages. `apps/mobile/public/isolate.js` adds `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: credentialless` to every response, and the page loads once more through it. A browser that is still not isolated after that one reload is told it cannot run the preview, so there is no reload loop. Where the server sends the headers itself, as CloudFront does, the worker is never registered.

A build with `EXPO_PUBLIC_STATIC_HOST=1` turns off everything that needs the server: nobody is signed in, nothing is requested, and the account page and the Friends feed say why.

Publishing is gated by a browser check. The build is served from a stand-in file host and opened in headless Chromium at phone and desktop size. It has to isolate itself, open the database and show the sample training without asking a server for anything. Only `main` publishes.

## What it costs

- The first visit loads the page twice.
- Safari and browsers on iOS still cannot run it, because they do not support `credentialless`.
- On this host, the worker is one more thing that sits between the app and the network.
- One tab at a time can hold the database file. A second tab of the demo keeps its log in memory, so it is gone when that tab closes.
- The web dashboard and the API are not part of this demo. They need a server.
