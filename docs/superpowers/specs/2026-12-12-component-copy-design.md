# Copying a component into an app, and keeping the copy up to date

Date: 2026-12-12. Branch: `feat/component-copy-cli`, from `feat/anime`. Status: prototype, `Button` in React only.

Tags: **[Decided]** by the maintainer; **[Call]** a choice of this spec.

## 1. The need

`className` restyles every element of a component for each state, but the elements and their order are fixed in the
adapter. An app that wants the icon after the label, a badge of its own or another order has to copy the component.
The maintainer wants that copy to keep receiving fixes and features, with a merge like git's, rather than become a dead
fork **[Decided]**.

## 2. What is copied **[Call]**

Only the markup. The component is split in two:

- a hook (`useButton`) in the adapter's public API: state, styles, interaction rules and the props of the native root;
- the component file (`Button.tsx`): markup over the hook, and nothing else.

The component file **is** the template: the package renders it and an app copies it, so there is no second version to
maintain. A behaviour fix lands in the hook or in `@udixio/core` and reaches a copy through `npm update`; only a change
of markup needs a merge.

## 3. The registry **[Call]**

The adapter's build writes `dist/registry/<name>/<File>` and `dist/registry/registry.json` (package, version,
framework, items), with the Vite plugin `udixioRegistry` of `@udixio/cli/registry`. The template is the component's
source with every relative import merged into one import from the package's entry, under a fixed two-line header. The
build fails when a template imports a name the entry does not export.

The registry ships inside the npm package, so the template always matches the installed logic: no network, no version
skew between the copy's base and the hook it calls.

## 4. The CLI: `@udixio/cli`, bin `udixio` **[Call]**

- `add <name>`: copies the template (default `src/components/udixio/`), records `udixio.lock.json` (framework, package,
  version, file) and keeps the template as copied in `.udixio/base/<name>/`. Both are committed with the app.
- `status [--check]`: for each copy, edited or not, update available or not (the installed template differs from the
  base), conflict markers left. `--check` exits with 1 on an update or a conflict, for CI.
- `diff [name]`: the app's changes since the base, and the package's changes since the base, apart.
- `update [name]`: `git merge-file` of the copy (yours), the base and the installed template (theirs). A copy without
  edits is replaced; a template that did not change only moves the version. The installed template becomes the next
  base, conflicts or not. An update refuses to run on a copy that still has markers.
- Formatting: the app's Prettier, when it has one, formats the template, and formats the base again at each command
  with the current settings, so a change of settings does not show as a change of every line.

## 5. Limits

- A line-based merge: heavy rewrites of the markup conflict often.
- Other components keep the package's `Button`.
- `git` is required.
- The hooks become public API: their breaking changes break copies, so they need to be settled before the stable
  release.

## 6. Next steps

1. Same split and registry for `Button` in Svelte (`createButton`) and Angular (a behaviour directive).
2. The other components, starting with the stable ones.
3. A "fix" flag in the manifest, so `status --check` can tell a fix from a feature.
