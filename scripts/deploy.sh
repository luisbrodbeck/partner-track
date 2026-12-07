#!/bin/sh
# Build for GitHub Pages (served under /partner-track/) and publish dist/ to the gh-pages branch.
set -e
cd "$(dirname "$0")/.."
REMOTE=$(git remote get-url origin)
BASE_PATH=/partner-track/ npm run build
touch dist/.nojekyll
cd dist
rm -rf .git
git init -q -b gh-pages
git add -A
git -c user.name="$(git -C .. config user.name)" -c user.email="$(git -C .. config user.email)" commit -q -m "Deploy $(date '+%Y-%m-%d %H:%M')"
git push -q -f "$REMOTE" gh-pages
rm -rf .git
echo "Deployed → https://luisbrodbeck.github.io/partner-track/"
