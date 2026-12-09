#!/usr/bin/env bash
# Publishes dist-pages to the gh-pages branch, which GitHub Pages serves as the
# web link. Run from the repository root after `npm run web:pages`.
set -euo pipefail

src="$(pwd)/dist-pages"
sha="$(git rev-parse --short HEAD)"
work="$(mktemp -d)"
summary="${GITHUB_STEP_SUMMARY:-/dev/null}"

root="$(pwd)"

[[ -f "$src/index.html" ]] || { echo "Build dist-pages first (npm run web:pages)"; exit 1; }

cleanup() {
  cd "$root"
  git worktree remove --force "$work" 2> /dev/null || true
  git branch -D "pages-first-$sha" > /dev/null 2>&1 || true
}
trap cleanup EXIT

if git ls-remote --exit-code --heads origin gh-pages > /dev/null; then
  git fetch --depth 1 origin gh-pages
  git worktree add --detach "$work" FETCH_HEAD
  cd "$work"
else
  # First publish: start gh-pages with no history from the app's branches.
  git worktree add --detach "$work" HEAD
  cd "$work"
  git checkout -q --orphan "pages-first-$sha"
fi

git rm -rqf --ignore-unmatch .
cp -r "$src/." .
touch .nojekyll
git add -A

if git diff --cached --quiet; then
  echo "The web link already has $sha"
  { echo "### Web link"; echo; echo "Already up to date."; echo; } >> "$summary"
  exit 0
fi

git -c user.name="github-actions[bot]" -c user.email="41898282+github-actions[bot]@users.noreply.github.com" \
  commit -qm "Web build for $sha"
git push origin HEAD:gh-pages
{ echo "### Web link"; echo; echo "Published the build of $sha. GitHub Pages picks it up in a minute or two."; echo; } >> "$summary"
