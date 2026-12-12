#!/usr/bin/env bash
# Publishes app/ to the gh-pages branch of `origin` (GitHub Pages).
# The mons/ symlink is copied as real files, since Pages doesn't follow symlinks.
#   app/tools/deploy_pages.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
REMOTE_URL="$(git -C "$ROOT" remote get-url origin)"
OUT="$(mktemp -d)"
trap 'rm -rf "$OUT"' EXIT

cp -rL "$ROOT/app/." "$OUT/"
rm -rf "$OUT/tools" "$OUT/test" "$OUT/serve.mjs"
touch "$OUT/.nojekyll"
# bump the service-worker cache so phones pick up the new version
sed -i "s/const VERSION = 'tp-[^']*'/const VERSION = 'tp-$(git -C "$ROOT" rev-parse --short HEAD)'/" "$OUT/sw.js"
echo "export const BUILD = '$(git -C "$ROOT" rev-parse --short HEAD)';" > "$OUT/js/version.js"

cd "$OUT"
git init -q -b gh-pages
git add -A
git -c user.name="$(git -C "$ROOT" config user.name || echo deploy)" \
    -c user.email="$(git -C "$ROOT" config user.email || echo deploy@localhost)" \
    commit -q -m "Deploy web app from $(git -C "$ROOT" rev-parse --short HEAD)"
git push -q -f "$REMOTE_URL" gh-pages
echo "pushed gh-pages ($(du -sh . | cut -f1))"
