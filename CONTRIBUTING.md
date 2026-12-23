# Contributing to Udixio UI

Thanks for taking the time to contribute! This page covers the setup, the branches and the pull requests.

By participating, you're expected to follow our [Code of Conduct](CODE_OF_CONDUCT.md).

## Set up the project

This is an [Nx](https://nx.dev) monorepo managed with [pnpm](https://pnpm.io). You need Node.js 22.13 or later and the pnpm version named in `package.json` (`corepack enable` installs it).

```bash
pnpm install
npx nx run-many -t build
npx nx run apps-doc:dev   # the documentation site, on localhost
```

The browser tests need the engines of Playwright once:

```bash
pnpm --filter @udixio/motion exec playwright install chromium firefox webkit
```

## Branches

- `main` holds the last stable release. It is the default branch, and **pull requests target it**.
- A long piece of work, such as the next major version, lives on its own `feat/*` branch until it is released. If your change depends on it, open an issue first: a maintainer tells you which branch to target.
- `release/v*` branches are created by the release workflow. Do not commit to them.
- `develop` only receives `main` back after a release. Do not branch from it.

Name your branch after the kind of change: `feat/*`, `fix/*`, `refactor/*`, `docs/*` or `chore/*`.

## Make a change

- **Components.** The behaviour, the styles and the contract live once in `packages/core`. React, Angular and Svelte are thin adapters on top, kept in parity: a change to one goes to the three. Read [Component authoring](docs/component-authoring.md) and [Component behavior](docs/component-behavior.md) first.
- **Styles.** Use Tailwind classes and the tokens of the theme, never a hardcoded colour, radius or spacing.
- **Tests.** Test what a user sees or does, through the public API. Whoever writes the code writes its tests.
- **Docs.** Update the pages of `apps/doc` with the change. Code, comments, commits and docs are in English.
- **Format.** `npx prettier --write <files>`.

[CLAUDE.md](CLAUDE.md) holds the detailed rules, for people and for coding agents.

### Compatibility

[Versioning and support](https://ui.udixio.fr/get-started/versioning) says what counts as a breaking change. In short:

- Keep the old API working, mark it `@deprecated` and name its replacement in the comment.
- Remove it only in a major version, and add the replacement to the [migration guide](apps/doc/src/data/pages/get-started/migration.mdx).

## Check your work

```bash
npx nx affected -t lint test build --parallel=1
```

The browser tests are heavy, so keep `--parallel` at 1 or 2. To run one project, use `npx nx test @udixio/core`. For a visual change, look at the result on the documentation site, in light and dark mode, and with reduced motion if something moves.

The look of every component is compared with a reference image, the same for React, Angular and Svelte:

```bash
npx nx run visual:test-visual   # compare
npx nx run visual:references    # write the images again, when the change is wanted
```

The images are only valid on Linux. On another system, let the `Visual tests` workflow compare them, and read the report it attaches to a failed run. See [apps/visual](apps/visual/README.md).

## Commit messages

We use [Conventional Commits](https://www.conventionalcommits.org/): they drive the versions and the package changelogs.

| Message                                           | Version bump |
| ------------------------------------------------- | ------------ |
| `fix(tabs): …`                                    | patch        |
| `feat(chip): …`                                   | minor        |
| `feat(theme)!: …`, or a `BREAKING CHANGE:` footer | major        |
| `docs: …`, `test: …`, `refactor: …`, `chore: …`   | none         |

The message ends up in a changelog, so write what changes for the person who uses the package.

## Open a pull request

1. Fork the repository, or branch from `main`.
2. Fill in the pull request template. A screenshot or a short video helps for a visual change.
3. The `PR Validation` workflow runs the lint, the tests and the build of what you changed. It runs only on pull requests to `main` and `develop`: for another target, say in the description which checks you ran. `Visual tests` also runs on pull requests to a `feat/*` branch.
4. A maintainer reviews and merges.

## Report a bug or ask for a feature

Use the [issue templates](https://github.com/Udixio/UI/issues/new/choose). For a vulnerability, follow [SECURITY.md](SECURITY.md) instead of opening an issue.

## Releases

Maintainers publish the packages with the workflows described in [.github/README.md](.github/README.md). You have nothing to do beyond the commit messages.
