# @udixio/cli

Copy a Udixio component's markup into your app, edit it freely, and keep merging the package's later changes into your
edits with a three-way merge, as `git merge` does.

```bash
npx @udixio/cli add button      # copy Button into src/components/udixio
npx @udixio/cli status          # which copies you edited, which ones the package changed
npx @udixio/cli diff button     # your changes and the package's changes, apart
npx @udixio/cli update          # merge the installed package's changes into your copies
```

Only the markup is copied: a copied `Button` calls `useButton` from `@udixio/ui-react`, so behaviour fixes reach it with
`npm update`. Commit `udixio.lock.json` and `.udixio/base/` with your copies: they hold the version and the markup each
copy was made from, the base of the next merge. `status --check` exits with 1 when a copy has an update to merge or a
conflict to resolve, for CI. `git` must be installed.

Preview: `Button` in React. Guide: [ui.udixio.fr/get-started/copy-components](https://ui.udixio.fr/get-started/copy-components).

## For adapter packages

`@udixio/cli/registry` builds the templates an app copies. Add its Vite plugin to the adapter's build:

```ts
import { udixioRegistry } from '@udixio/cli/registry';

udixioRegistry({
  packageRoot: __dirname,
  framework: 'react',
  items: [{ name: 'button', source: 'src/lib/components/Button.tsx' }],
});
```

It writes `dist/registry`, and fails when a template imports a name the package's entry does not export.
