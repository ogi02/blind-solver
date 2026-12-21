#!/usr/bin/env bash
# Checks that a deployed site serves the build in dist/.
# Usage: scripts/smoke.sh https://blind-learner.pages.dev
set -euo pipefail
url=${1%/}
script=$(grep -oE '/assets/index-[A-Za-z0-9_-]+\.js' dist/index.html | head -1)
[ -n "$script" ] || { echo "No app script found in dist/index.html"; exit 1; }
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

serves_build() { curl -fsS -m 10 "$url$1" -o "$tmp/page" 2>"$tmp/error" && grep -qF "$script" "$tmp/page"; }
cache_of() { curl -fsS -m 10 -o /dev/null -D - "$url$1" | tr -d '\r' | grep -i '^cache-control:' || true; }
fail() { echo "FAIL  $1"; exit 1; }

# A new deployment can take a moment to reach every edge location.
for attempt in $(seq 1 20); do
  serves_build / && break
  [ "$attempt" = 20 ] && fail "$url does not serve this build. $(cat "$tmp/error")"
  sleep 3
done
echo "PASS  home page serves this build"

serves_build /some/deep/link || fail "deep links do not load the app"
echo "PASS  deep links load the app"

curl -fsS -m 10 "$url$script" -o "$tmp/script"
cmp -s "$tmp/script" "dist$script" || fail "$script differs from the build"
curl -fsS -m 10 "$url/sw.js" -o "$tmp/sw"
cmp -s "$tmp/sw" dist/sw.js || fail "sw.js differs from the build"
echo "PASS  app script and service worker match the build"

for path in / /sw.js /manifest.webmanifest; do
  cache_of "$path" | grep -q 'no-cache' || fail "$path may be cached: $(cache_of "$path")"
done
cache_of "$script" | grep -q 'immutable' || fail "$script is not cached: $(cache_of "$script")"
echo "PASS  cache headers"
