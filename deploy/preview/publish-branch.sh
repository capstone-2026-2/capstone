#!/usr/bin/env bash
# Replaces a branch with one commit that holds the files of a directory.
set -euo pipefail
directory=$1
branch=$2
git -C "$directory" init -q -b "$branch"
git -C "$directory" config user.name 'github-actions[bot]'
git -C "$directory" config user.email '41898282+github-actions[bot]@users.noreply.github.com'
git -C "$directory" remote add origin "https://x-access-token:${GITHUB_TOKEN}@github.com/${GITHUB_REPOSITORY}.git"
# The previous commit lets the push skip files that did not change.
git -C "$directory" fetch -q --depth 1 origin "$branch" || true
git -C "$directory" add -A
git -C "$directory" commit -q -m "Build ${GITHUB_SHA}"
git -C "$directory" push -q -f origin "HEAD:$branch"
rm -rf "$directory/.git"
