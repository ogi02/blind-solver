#!/usr/bin/env bash
# Checks that a deployed site serves the build in dist/.
# Usage: scripts/smoke.sh https://blind-learner.pages.dev
# Everything is retried together, because a new deployment reaches Cloudflare's
# locations at different moments. SMOKE_TIMEOUT sets the limit in seconds.
set -uo pipefail
url=${1%/}
deadline=$((SECONDS + ${SMOKE_TIMEOUT:-90}))
assets=$(grep -oE '/assets/[A-Za-z0-9._-]+' dist/index.html | sort -u)
[ -n "$assets" ] || { echo "FAIL  no assets found in dist/index.html"; exit 1; }
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

# get <path>: saves the body and headers, sets $status and $cache.
get() {
  status=$(curl -sS -m 10 -o "$tmp/body" -D "$tmp/headers" -w '%{http_code}' "$url$1" 2>"$tmp/error") || {
    reason="$1: $(cat "$tmp/error")"
    return 1
  }
  cache=$(tr -d '\r' <"$tmp/headers" | grep -i '^cache-control:')
  return 0
}
expect() { "${@:2}" || { reason=$1; return 1; }; }

check_site() {
  local path asset
  for path in / /some/deep/link; do
    get "$path" || return 1
    expect "$path returns $status" test "$status" = 200 || return 1
    for asset in $assets; do
      expect "$path does not serve this build" grep -qF "$asset" "$tmp/body" || return 1
    done
  done
  for path in / /manifest.webmanifest /sw.js; do
    get "$path" || return 1
    expect "$path may be cached ($cache)" grep -q 'no-cache' <<<"$cache" || return 1
  done
  expect "sw.js differs from the build" cmp -s "$tmp/body" dist/sw.js || return 1
  for asset in $assets; do
    get "$asset" || return 1
    expect "$asset differs from the build" cmp -s "$tmp/body" "dist$asset" || return 1
    expect "$asset is not cached ($cache)" grep -q 'immutable' <<<"$cache" || return 1
  done
  get /assets/missing-file.js || return 1
  expect "a missing asset returns $status instead of 404" test "$status" = 404 || return 1
}

until check_site; do
  if [ "$SECONDS" -ge "$deadline" ]; then
    echo "FAIL  $url: $reason"
    exit 1
  fi
  echo "Waiting: $reason"
  sleep 3
done
echo "PASS  $url serves this build, with working deep links and cache headers"
