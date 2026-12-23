# @udixio/tailwind

Turns an [`@udixio/theme`](https://www.npmjs.com/package/@udixio/theme) colour
scheme into a Tailwind stylesheet.

It writes the semantic tokens out as `--color-*` custom properties — light,
dark, and any sub-themes — so `bg-primary`, `text-on-surface-variant` and the
rest become ordinary Tailwind utilities. It also ships a small Tailwind plugin
of its own for state layers and motion.

## Using an AI coding agent?

See [ui.udixio.fr/agents](https://ui.udixio.fr/agents) for a Claude Code/Codex plugin that resolves
this package's exact installed API and usage patterns — or a plain-markdown doc mirror any agent
can fetch with zero setup.

## Install

```bash
npm install @udixio/tailwind @udixio/theme
npm install -D tailwindcss
```

## Set up

**1 — Describe the theme.** `defineConfig` takes the theme's options and the
plugin's, flat, and wires `TailwindPlugin` and `FontPlugin` for you:

```ts
// theme.config.ts
import { defineConfig } from '@udixio/tailwind';

export default defineConfig({
  sourceColor: '#6750A4',
  outFile: 'src/udixio.generated.css',
});
```

`sourceColor` is the only required option. The variant defaults to `Udixio`.

**2 — Run the generator.** The Vite plugin loads the config and regenerates
the stylesheet, watching it in dev. If `outFile` already exists, it is served
immediately while the theme is refreshed in the background:

```ts
// vite.config.ts
import tailwindcss from '@tailwindcss/vite';
import udixio from '@udixio/tailwind/vite';

export default defineConfig({ plugins: [tailwindcss(), udixio()] });
```

It takes `configPath` (`'./theme.config'` by default) and `verbose`. Or pass
the config itself — `udixio({ config })`, with `import config from
'./theme.config'` — and Vite restarts on changes by itself, the config being
an import of the Vite config.

For other bundlers, `@udixio/theme` ships `webpackPlugin`, `esbuildPlugin` and
`rollupPlugin` (and `vitePlugin`, the same generator without the browser
build below). If your toolchain takes none of them, `npx udixio-theme build
--watch` does the same from a script.

**3 — Import what it wrote.**

```css
@import 'tailwindcss';
@import './udixio.generated.css';
```

## Options

Everything below sits at the top level of `defineConfig`, alongside the theme's
own options.

| Option                  | Default      |                                                                                                                   |
| ----------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------- |
| `outFile`               | —            | Where to write the stylesheet. Also added to a sibling `.gitignore`, being a build artifact.                      |
| `darkMode`              | `'class'`    | `'class'` toggles on a selector, `'media'` follows `prefers-color-scheme`.                                        |
| `darkSelector`          | `'.dark'`    | The selector that turns dark mode on.                                                                             |
| `lightSelector` | `'.light'` | The selector that keeps an element light inside a dark one. |
| `dynamicSelector`       | `'.dynamic'` | Where the live variables land. Elements outside it keep the build-time values.                                    |
| `subThemes`             | `{}`         | Named variants, applied with `.theme-{name}`.                                                                     |
| `resetColors`           | `true`       | Emits `--color-*: initial`, dropping Tailwind's own palette. Set `false` to keep `red-500` and friends alongside. |
| `responsiveBreakPoints` | `{ lg: 1.125 }` | Scales the type ramp per breakpoint: the value is a ratio, not a width. |
| `ssr`                   | `false`      | Pure CSS variables, no `@theme`/`@plugin` directives, no filesystem. Set for you by `generateThemeCss()`.         |

### Sub-themes

```ts
import { Color } from '@udixio/theme';

const sourceColor = Color.from({ hue: 280, chroma: 45, tone: 75 });

subThemes: {
  green: sourceColor.withHue(155),
  cyan: 205,
  forest: '#2E7D32',
}
```

```html
<section class="theme-green">
  <button class="bg-primary text-on-primary">Green button</button>
</section>
```

Only the **hue** of each value is read — chroma and tone always come from
`sourceColor`, so every sub-theme stays in step with the rest of the scheme.
A `Color`, a bare hue, or a hex all work.

## Generate runtime CSS

`generateThemeCss` returns the browser-compatible stylesheet without writing a
file or emitting Tailwind directives. Use it for SSR or pass the result as
`initialCss` to a framework `ThemeProvider`:

```ts
import { generateThemeCss } from '@udixio/tailwind';

const initialCss = await generateThemeCss(config);
```

An optional second callback receives the theme API before its first load, so
server code can apply a user or tenant-specific palette.

## The Tailwind plugin

Separate from the generator, and added in CSS:

```css
@plugin "@udixio/tailwind";
```

The static stylesheet (`outFile`, `generateStaticThemeCss`) already includes
this line. It provides the state layer and motion utilities the component
libraries rely on.

### Motion per breakpoint

`motion-none` turns an element's motion off, with any variant, so the motion can change by breakpoint:

```html
<div data-motion-presence="rise" class="md:motion-enter-[fade]"></div>
```

Here the element rises in on small screens, and from `md` up it plays `fade` on entering instead, a motion the app defines. The name goes in brackets, as motion names are not theme values. A name that `@udixio/motion` does not define is reported once in development, and the element's own motion plays.

To change one trigger only, use `motion-<trigger>-[name]` or `motion-<trigger>-none`, where the trigger is `enter`, `exit`, `change`, `in-view`, `hover`, `focus`, `press`, `scroll`, `pointer` or `loop`. They set `--udx-motion-<trigger>`, so `md:motion-in-view-none` turns the in-view motion off from `md` up. `motion-layout-none` turns the layout motion off.

### Reduced motion

`motion-reduce:` and `motion-safe:` follow the page's motion policy, as
`@udixio/motion` reads it: motion is reduced when the system asks for it, or
when `<html data-motion-policy="reduce">` is set. Any other value, or no
attribute, leaves the system in charge. `not-motion-reduce:` and
`not-motion-safe:` are the same two rules, each the negation of the other.

The plugin registers the `not-` forms, so Tailwind sorts them after every other
variant, `md:` and `dark:` included. Tailwind's own `not-` variants sort before
them. Where a `not-` form and an `md:` or `dark:` utility set the same property
with the same specificity, and both apply, the `not-` form wins. A state variant
such as `hover:` has more specificity and still wins.

To replace them, redefine all four, or none: a `@custom-variant` of one name
leaves the other three on the policy.

In a stylesheet that does not load `@plugin "@udixio/tailwind"`, such as the SSR
stylesheet from `generateThemeCss()` or one you write yourself, they are
Tailwind's own variants and follow the system setting alone.

## Node and browser

Two entry points. The node build writes `outFile` to disk; the browser build
does everything except touch the filesystem, which is what SSR and the live
theme editor use. Your bundler picks the right one.

`generateStaticThemeCss(config)` — the full stylesheet as a string, exactly
what the generator writes to `outFile` — is available from both.

### The Vite plugin in the browser

`@udixio/tailwind/vite` has a browser build too, for bundlers that run Vite
plugins outside Node — a preview engine bundling `vite.config.js` in the
browser, say. Resolved through the `browser` export condition, it reaches no
`fs`, `process` or config loader, so:

- `config` is required: `udixio({ config })`, with the config imported from
  `theme.config.ts` by the Vite config;
- the stylesheet is served in memory instead of written: an import of the
  `outFile` basename (`./udixio.generated.css` by default) and the id
  `virtual:udixio/theme.css` both resolve to the generated CSS through
  `resolveId`/`load` — so a stylesheet that `@import`s the generated file
  needs no change between Node and browser, provided the engine resolves CSS
  imports through the plugins (Vite itself does not; under Vite, import the
  file the node build writes);
- `plugin.tailwind` carries the JavaScript modules behind the generated CSS's
  `@plugin` directives — `{ '@udixio/tailwind': <the Tailwind plugin> }` —
  for a Tailwind that cannot resolve them from `node_modules`;
- there are no dev-server hooks (`configureServer`, `handleHotUpdate`).

## Development

```bash
npx nx build tailwind
npx nx test tailwind
```

`characterization.spec.ts` holds a golden copy of the resolved CSS for a
reference config. A failure means the output moved — say whether you meant it,
then `vitest -u`.

## Documentation

[ui.udixio.fr/theme/advanced/plugins/tailwind](https://ui.udixio.fr/theme/advanced/plugins/tailwind)
