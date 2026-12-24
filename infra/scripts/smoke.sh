#!/usr/bin/env bash
# Asks a deployment what a visitor's browser would ask, and stops at the first wrong answer.
# Usage: smoke.sh <url>            WEB=false skips the web app, for a deployment without it.
set -euo pipefail

url=${1%/}
fetch() { curl --fail --silent --show-error --retry 5 --retry-delay 3 --retry-all-errors "$@"; }
# The whole answer is read before it is searched, so a match cannot cut the download short.
expect() {
  local text=$1 body
  shift
  body=$(fetch "$@")
  grep --quiet --fixed-strings -- "$text" <<< "$body"
}
say() { printf 'ok  %s\n' "$1"; }

expect '"ok":true' "$url/health"
say "the API answers"

# Without these two headers the phone app's database cannot start in a browser.
headers=$(fetch --head "$url/app/" | tr -d '\r' | tr '[:upper:]' '[:lower:]')
grep --quiet '^cross-origin-opener-policy: same-origin$' <<< "$headers"
grep --quiet '^cross-origin-embedder-policy: credentialless$' <<< "$headers"
expect 'allow="cross-origin-isolated"' "$url/app/frame.html"
say "the phone app is served, isolated, with its frame page"

expect '"handle":"alex"' "$url/public/users/alex"
say "the demo data is in place"

fetch --output /dev/null --request POST "$url/api/auth/sign-in/demo" \
  --header "Content-Type: application/json" --header "Origin: $url" --data '{}'
say "a visitor can enter the demo account"

if [[ "${WEB:-true}" != "false" ]]; then
  # The landing page runs the phone app in a frame, which needs the same isolation as the app.
  headers=$(fetch --head "$url/" | tr -d '\r' | tr '[:upper:]' '[:lower:]')
  grep --quiet '^cross-origin-opener-policy: same-origin$' <<< "$headers"
  grep --quiet '^cross-origin-embedder-policy: credentialless$' <<< "$headers"
  expect "Open the dashboard demo" "$url/"
  say "the landing page is served, isolated"

  # All at once, like a browser: from the bucket this works, from the servers a new account refuses some.
  scripts=$(fetch "$url/" | grep --only-matching '/_next/static/[^"\\ ]*\.js' | sort --unique)
  xargs --max-procs=20 --replace={} curl --fail --silent --show-error --output /dev/null "$url{}" \
    <<< "$scripts"
  headers=$(fetch --head "$url$(head --lines=1 <<< "$scripts")")
  grep --quiet --ignore-case '^server: AmazonS3' <<< "$headers"
  say "the dashboard's files come from the bucket"

  expect "Sign in" "$url/login"
  # Rendered by the web server, which asks the API through the CDN like a browser would.
  expect "Alex Demo" "$url/u/alex"
  say "the web app renders, and reaches the API"
fi
