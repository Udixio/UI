# GitFlow Release Process with GitHub Actions

This repository uses GitFlow for managing releases with GitHub Actions. This document explains the workflow and how to use it.

## Branching Strategy

We follow the GitFlow branching model:

- `main`: Production-ready code
- `develop`: Development branch where features are integrated
- `feature/*`: Feature branches for new development
- `release/v*`: Release branches for preparing new releases
- `hotfix/*`: Hotfix branches for urgent production fixes

## Workflows

### PR Validation (`pr-validation.yml`)

This workflow runs automatically when pull requests are created or updated against the `develop` or `main` branches.

It performs:
- Linting
- Testing
- Building

### Release Process (`release.yml`)

This workflow is manually triggered from the branch whose changes should be
released. Stable releases should start from `develop`; prereleases may start
from a feature branch.

To start a release:
1. Go to the "Actions" tab in GitHub
2. Select the "Release Process" workflow
3. Click "Run workflow"
4. Leave `tag` empty for a stable release, or pick `next` / `beta` for a prerelease
5. Stable only: optionally give a `version` (such as `1.0.0`, applied to every released project; or `major`, `minor`
   or `patch`, which bumps each project from its own version, so `major` takes `0.x` to `1.0.0` and `5.x` to `6.0.0`;
   empty = computed from conventional commits) and `projects` (comma-separated Nx projects; empty = every package)

The workflow will:
1. Update versions and generate changelogs on the selected source branch
2. Push the release commit and tags back to that branch
3. Publish a prerelease directly, or open a stable release pull request to `main`

Prerelease version resolution checks matching Git tags across every branch, so
a release started from a different feature branch still continues the existing
`next` or `beta` sequence. Release runs are serialized across branches, and the
release commit and Git tags are pushed atomically. A failed run can therefore
be rerun without leaving a tag detached from its release commit.

### Publish Packages (`publish.yml`)

This workflow runs automatically when a release pull request is merged to `main`.

It performs:
1. Installing and building the packages
2. Publishing them to npm with provenance, tagged `latest`: only the packages with a stable version get the tag, so
   `latest` never points at a prerelease
3. Merging changes back to `develop`

## Development Workflow

1. Create feature branches from `develop`
2. Make changes and commit using conventional commit messages
3. Create a PR to merge back to `develop`
4. When ready to release, run the Release Process workflow
5. Review the release PR and merge to `main`
6. The Publish workflow will automatically run to publish packages

## Conventional Commits

We use conventional commits to automatically determine version numbers and generate changelogs. Please follow this format for your commit messages:

- `feat: add new feature` (triggers a minor version bump)
- `fix: fix a bug` (triggers a patch version bump)
- `docs: update documentation` (no version bump)
- `chore: update dependencies` (no version bump)
- `BREAKING CHANGE: major change` (triggers a major version bump)

## Manual Release

To give a version instead of computing it from conventional commits (for example `1.0.0` for a first stable
release), fill the `version` input of the Release Process workflow, and `projects` to limit it to some packages.
