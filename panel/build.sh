#!/bin/sh
# Build a single-file CPA control panel from a pinned, unmodified upstream revision.
set -eu
root=$(CDPATH='' cd "$(dirname "$0")/.." && pwd)
upstream=https://github.com/router-for-me/Cli-Proxy-API-Management-Center.git
revision="${PANEL_REVISION:-98adea3111c90721ad458d7c9b547376e2829b9e}"
export VERSION="${PANEL_VERSION:-v1.29.9+subscription-quota.1}"
[ "$(bun --version)" = "1.4.3" ] || { echo 'Use Bun 1.4.3' >&2; exit 1; }
[ "$(node -p 'process.versions.node.split(".")[0]')" = 24 ] || { echo 'Use Node.js 24' >&2; exit 1; }
printf '%s\n' "$revision" | grep -Eq '^[0-9a-f]{40}$'
printf '%s\n' "$VERSION" | grep -Eq '^v[0-9]+[.][0-9]+[.][0-9]+[+]subscription-quota[.][0-9]+$'
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
git init -q "$work"
cd "$work"
git fetch -q --depth=1 "${PANEL_SOURCE:-$upstream}" "$revision"
git checkout -q --detach FETCH_HEAD
test "$(git rev-parse HEAD)" = "$revision"
cmp LICENSE "$root/panel/LICENSE.management-center"
git apply --check "$root/panel/management.patch"
bun install --frozen-lockfile
# When tracking a release, require its unmodified source to reproduce the official asset.
if [ -n "${PANEL_UPSTREAM_SHA256:-}" ]; then
  test "$(printf '%s' "$PANEL_UPSTREAM_SHA256" | wc -c)" -eq 64
  printf '%s\n' "$PANEL_UPSTREAM_SHA256" | grep -Eq '^[a-f0-9]{64}$'
  VERSION="${VERSION%%+*}" bun run build
  printf '%s  dist/index.html\n' "$PANEL_UPSTREAM_SHA256" | sha256sum -c -
  rm -f dist/index.html
fi
git apply "$root/panel/management.patch"
bun run verify
mkdir -p "$root/dist"
cp dist/index.html "$root/dist/management.html"
cd "$root/dist"
sha256sum management.html > management.html.sha256
cat management.html.sha256
