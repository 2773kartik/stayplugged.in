#!/usr/bin/env bash
# Used by .github/workflows/release.yml. Chooses the release branch to deploy, cutting one
# from main when needed, and outputs its name and commit. Outputs nothing to skip the release.
set -euo pipefail

# Files that affect the deployed site.
DEPLOYABLE=(stayplugged database package.json package-lock.json)

summary() { echo "$*" >> "$GITHUB_STEP_SUMMARY"; }

deploy() {
  echo "branch=$1" >> "$GITHUB_OUTPUT"
  echo "sha=$2" >> "$GITHUB_OUTPUT"
  summary "Releasing \`$1\` at \`$2\`"
}

exists() { git show-ref --verify --quiet "refs/remotes/origin/$1"; }

if [[ "$GITHUB_EVENT_NAME" == push ]]; then
  latest=$(git for-each-ref --sort=-v:refname --count=1 --format='%(refname:lstrip=3)' 'refs/remotes/origin/release/*')
  if [[ "$GITHUB_REF_NAME" != "$latest" ]]; then
    echo "::error::$GITHUB_REF_NAME is not the current release branch ($latest), so it was not deployed."
    exit 1
  fi
  deploy "$GITHUB_REF_NAME" "$GITHUB_SHA"
  exit 0
fi

if [[ -n "${RELEASE:-}" ]]; then
  if [[ ! "$RELEASE" =~ ^release/[0-9]{4}-[0-9]{2}-[0-9]{2}(\.[0-9]+)?$ ]] || ! exists "$RELEASE"; then
    echo "::error::The release input is not an existing release branch."
    exit 1
  fi
  deploy "$RELEASE" "$(git rev-parse "refs/remotes/origin/$RELEASE")"
  exit 0
fi

main=$(git rev-parse refs/remotes/origin/main)
live=$(git for-each-ref --sort=-v:refname --count=1 --format='%(refname)' 'refs/tags/deployed/*')
if [[ -n "$live" ]] && git diff --quiet "$live" "$main" -- "${DEPLOYABLE[@]}"; then
  summary "Nothing to release: main matches what is deployed."
  exit 0
fi

base="release/$(TZ=Asia/Kolkata date +%F)"
branch=$base
n=2
while exists "$branch"; do
  branch="$base.$n"
  n=$((n + 1))
done
git push origin "$main:refs/heads/$branch"
deploy "$branch" "$main"

# List the pull requests in this release, with the manual steps each one recorded.
[[ -n "$live" ]] || exit 0
summary $'\n## Pull requests'
git log --first-parent --format=%s "$live..$main" |
  sed -nE 's/^Merge pull request #([0-9]+) .*/\1/p; s/.*\(#([0-9]+)\)$/\1/p' |
  while read -r pr; do
    # Informational only, so a failed lookup does not stop the release.
    body=$(gh pr view "$pr" --json title,body --jq '"### #'"$pr"' " + .title + "\n" + .body' < /dev/null) || continue
    summary "$(tr -d '\r' <<< "$body" | awk 'NR == 1 { print; next } /^## / { on = /^## Manual steps/; next } on')"
  done
