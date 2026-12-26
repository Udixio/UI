# Releases and workflows

How the packages are versioned and published. For contributing a change, see [CONTRIBUTING.md](../CONTRIBUTING.md).

## Branches

| Branch       | Role                                                                                             |
| ------------ | ------------------------------------------------------------------------------------------------ |
| `main`       | The last stable release, and the target of pull requests                                         |
| `feat/*`     | A long piece of work, such as the next major version. Prereleases are published directly from it |
| `release/v*` | Created by the release workflow to bring a stable release to `main`                              |
| `develop`    | Receives `main` back after each stable release, so it lags behind. Nothing is developed on it    |

## Publish a prerelease

Run **Release Process** (`release.yml`) from the branch that holds the work, with `tag` set to `next` or `beta`. The workflow runs the tests, computes the versions, pushes the release commit and its Git tags to that branch, and publishes to npm under that tag.

The version continues the existing `next` or `beta` sequence, whatever branch it was started from. Runs are serialized, and the commit and its tags are pushed together, so a failed run can be started again.

## Publish a stable release

1. In [CHANGELOG.md](../CHANGELOG.md), write what changes for the users under `Unreleased`: what is new, what changes, what is removed. For a major version, also complete the [migration guide](../apps/doc/src/data/pages/get-started/migration.mdx).
2. Run **Release Process** from the branch to release, with `tag` empty. Two optional inputs:
   - `version`: `major`, `minor` or `patch` bumps each package from its own version (`major` takes 0.x to 1.0.0 and 5.x to 6.0.0); a number such as `1.0.0` is given to every released package. Empty, the versions come from the commit messages.
   - `projects`: the Nx projects to release, separated by commas. Empty, all of them.
3. The workflow runs the tests, pushes the release commit and its Git tags to the source branch, then opens a pull request from `release/v*` to `main`.
4. In that pull request, replace `Unreleased` in `CHANGELOG.md` with the versions and the date.
5. Merge it. **This publishes to npm.** The same workflow builds the packages, publishes them with provenance, and merges `main` into `develop`. The npm tag `latest` only goes to the packages that have a stable version. If the publication fails, fix the cause on `main` and run **Release Process** with `tag` set to `latest`: the versions already on npm are skipped.

npm accepts the packages from `release.yml` only, as each package's trusted publisher, and a trusted publisher cannot create a package. Before the first release of a new package, an owner of the npm scope runs `bash scripts/create-npm-package.sh @udixio/<name>`.

The versions are computed from the Git tags. If a release was versioned but never merged, its tags already exist: running the workflow again bumps **from them**, so `major` would skip a number. Fix the open `release/v*` pull request instead, or give `version` and `projects` explicitly.

## Workflows

| File                    | Starts                                                 | Does                                                                                                         |
| ----------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `pr-validation.yml`     | On a pull request to `main` or `develop`               | Lint, tests and build of the affected projects, and the motion budgets                                       |
| `release.yml`           | By hand, or when a `release/v*` pull request is merged | Versions, changelogs, then a prerelease or a release pull request; publishes the stable versions once merged |
| `motion-nightly.yml`    | Every night on `main`, or by hand                      | The long motion tests                                                                                        |
| `deploy-doc-vercel.yml` | On a push to `main` that touches the site              | Deploys the documentation site                                                                               |
