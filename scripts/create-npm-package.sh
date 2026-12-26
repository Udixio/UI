#!/usr/bin/env bash
# Creates a package on npm and lets the release workflow publish it. Run once per new package, by an owner of the scope:
#   bash scripts/create-npm-package.sh @udixio/motion
# A trusted publisher can only publish a package that exists, so an empty 0.0.0 goes first. It is replaced as `latest` by the first
# release. It works in a temporary folder: no local file is read or changed.
set -euo pipefail

name="${1:?usage: create-npm-package.sh <package name>}"
repo=Udixio/UI
npm=(npx --yes npm@11)

dir="$(mktemp -d)"
trap 'rm -rf "$dir"' EXIT
cd "$dir"

"${npm[@]}" whoami > /dev/null 2>&1 || "${npm[@]}" login

if "${npm[@]}" view "$name" name > /dev/null 2>&1; then
  echo "$name is already on npm."
else
  cat > package.json <<JSON
{
  "name": "$name",
  "version": "0.0.0",
  "description": "Placeholder: the first release follows.",
  "license": "Apache-2.0",
  "repository": { "type": "git", "url": "https://github.com/$repo.git" }
}
JSON
  "${npm[@]}" publish --access public --tag next
fi

"${npm[@]}" trust github "$name" --repository "$repo" --file release.yml --allow-publish --yes
echo "Done: release.yml can publish $name."
