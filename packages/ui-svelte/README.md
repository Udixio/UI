# @udixio/ui-svelte

Svelte 5 adapter of the Udixio UI component library: thin runes-based bindings over the
framework-agnostic contracts, styles, behaviors and DOM controllers of `@udixio/core`.

- Components ship as `.svelte` sources plus `.d.ts` (built by `svelte-package`); the consumer's
  Vite/SvelteKit build compiles them. Requires `svelte` `^5.46`.
- `@udixio/core` is a peer dependency so the consumer resolves one core instance.
- Controllable values are `$bindable`; owners that need to reject a change use a Svelte 5 function
  binding. Content goes through snippets.
- `ThemeProvider` uses the shared worker to generate runtime stylesheets from
  the shared `defineConfig` output.

## Install

```bash
npm install @udixio/ui-svelte @udixio/core @udixio/motion @udixio/theme @udixio/tailwind
npm install -D tailwindcss @tailwindcss/vite
```

[ui.udixio.fr/get-started/svelte](https://ui.udixio.fr/get-started/svelte) goes from an empty SvelteKit or Vite app to a first
component.

## Runtime theme updates

Wrap the elements inside the configured `dynamicSelector`. The provider rebuilds
the dynamic CSS when its `config` prop changes; `initialCss` can carry CSS
generated on the server. `generateThemeCss` is exported from both
`@udixio/ui-svelte` and `@udixio/tailwind` for server-side generation.

```svelte
<script lang="ts">
  import { defineConfig } from '@udixio/tailwind';
  import { ThemeProvider } from '@udixio/ui-svelte';

  const themeConfig = defineConfig({
    sourceColor: '#6750A4',
    dynamicSelector: '.dynamic',
  });
</script>

<ThemeProvider config={themeConfig} onLoad={(api) => console.log(api.colors.get('primary').hex)}>
  <main class="dynamic">Application content</main>
</ThemeProvider>
```

### SvelteKit

The components render on the server and hydrate as they are. Generate the dynamic CSS in the `load` of the root layout, and
pass it to the provider as `initialCss`, so that the first paint already has it:

```ts
// src/routes/+layout.server.ts
import { generateThemeCss } from '@udixio/ui-svelte';
import themeConfig from '../../theme.config';

export const load = async () => ({
  themeCss: await generateThemeCss(themeConfig),
});
```

```svelte
<!-- src/routes/+layout.svelte -->
<script lang="ts">
  import { ThemeProvider } from '@udixio/ui-svelte';
  import themeConfig from '../../theme.config';

  let { data, children } = $props();
</script>

<ThemeProvider config={themeConfig} initialCss={data.themeCss} />
{@render children()}
```

See `docs/component-authoring.md` at the repository root for the authoring standard.

## Motion

`motion` and `presence` come from `@udixio/ui-svelte`: they bind `@udixio/motion` to an element through `{@attach}`. The first argument
takes the triggers of the element (`{ presence: 'fade', hover: 'lift' }`); the optional second is a getter for the values that change apart
from them (`present`, `state`, `change: { watch }`, `layout: { watch }`, `loop: { paused }`, `onStart`, `onEnd`), and a change of the getter
updates the element in place.

- An element that stays in the DOM is rendered with `hidden={!open}`, so its content is in the server HTML. `present` follows `hidden` as in
  HTML: the exit plays while the element is still displayed, and then `hidden` hides it. An element absent when it attaches is hidden at once,
  and plays no exit.
- Transient UI goes in an `{#if}` with `transition:presence`: the element stays until its exit has played, and coming back before then cancels
  the exit.
- Content the page had before the attachment, such as server markup that Svelte hydrates, plays no entry. Content that a script inserts plays
  its entry, unless `presence.enterOnAttach` says otherwise.
- On a Udixio component the attachment reaches its root, which carries both the state and the pixels.

```svelte
<script lang="ts">
  import '@udixio/motion/presets';
  import { Card, motion, presence } from '@udixio/ui-svelte';

  let { open, saved }: { open: boolean; saved: boolean } = $props();
</script>

<Card hidden={!open} {@attach motion({ presence: 'fade' }, () => ({ present: open }))}>
  Weekly report
</Card>

{#if saved}
  <p {@attach motion({ presence: 'rise' })} transition:presence>Saved</p>
{/if}
```

## Build notes

`svelte-package` emits declarations through `svelte2tsx`, whose virtual `.svelte.ts` files trip
`noUnusedLocals` and reference `svelteHTML` outside its own type environment. The base tsconfig's
`noEmitOnError` would therefore emit nothing, so `tsconfig.package.json` relaxes those two options
for the emit only; `svelte-check` (the `typecheck` target) remains the real type gate. It also
drops the `development` export condition so `@udixio/core` is resolved through its built typings,
a real package boundary, rather than its sources.
