// A plain file host cannot send the two headers that isolate a page, and SQLite's shared memory
// needs an isolated page. This worker adds them to what the host sends. Only the build made for
// such a host registers it; where the server sends the headers itself, it is never loaded.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

const WITHOUT_BODY = [101, 204, 205, 304];

self.addEventListener("fetch", (event) => {
  const asked = event.request;
  // A request the browser makes for itself, which fetch() refuses to repeat.
  if (asked.cache === "only-if-cached" && asked.mode !== "same-origin") return;
  // Under "credentialless", another site's file is let in only if it was asked for without cookies.
  const request = asked.mode === "no-cors" ? new Request(asked, { credentials: "omit" }) : asked;
  event.respondWith(
    fetch(request).then((response) => {
      // An opaque answer from another site can be neither read nor rewritten.
      if (response.status === 0) return response;
      const headers = new Headers(response.headers);
      headers.set("Cross-Origin-Opener-Policy", "same-origin");
      headers.set("Cross-Origin-Embedder-Policy", "credentialless");
      return new Response(WITHOUT_BODY.includes(response.status) ? null : response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    }),
  );
});
