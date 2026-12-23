# Study 03 — Audit of Udixio customization docs, from an AI agent's point of view

Date: 2026-12-01. Scope: `apps/doc` (branch `feat/anime`, local checkout), package READMEs, `docs/component-authoring.md`, and the live site https://ui.udixio.fr (checked with curl on 2026-12-01). Read-only study: nothing in the repository was edited.

Question: could an agent working in a downstream React, Angular or Svelte project build a brand on Udixio (theme API plus wrapper components) using only what the docs say?

---

## 0. Key facts first

1. **Production lags the branch.** The live site is built from `main`. On 2026-12-01 these URLs return 404: `/llms.txt`, `/motion`, `/motion/tokens`, `/motion-manifest.json`, `/get-started/svelte`, `/llms-full.txt`, `/index.md`. Only `feat/anime` (and `docs/motion-step4-rulings`) contains `apps/doc/public/llms.txt` (commit 1a8e9fe2) and the whole motion section. `git diff --stat main...feat/anime -- apps/doc`: 853 files, +94k lines. Some live `.md` content is also behind the branch. For example, live `/components/button.react.md` still says "pass a Motion `transition`", while the branch says "pass a `motion` with a `timing`". **An agent that reads the live docs today gets an older contract than the one the plugin will target.**
2. **Customization is documented for the theme, not for components.** Theme colours, palettes, variants, contrast, dark mode, sub-themes and typography are documented well. Shape and radius, elevation and shadow utilities, state-layer utilities, density, and wrapping a component with branded defaults are **not documented at all**. Shape is not even themeable: corner radii are hardcoded in `@udixio/core` styles.
3. **The `.md` mirror works for components and is weak for everything else.** Component pages are rendered into clean markdown with example sources inlined per framework. Content pages (theme, get-started, agents) are served as the **raw MDX body**, so imports and `<Code>` JSX leak through and the examples are missing. Motion pages are `.astro` and have no `.md` mirror at all.
4. **There is an `llms.txt` but it does not cover customization.** It lists the motion pages, the components catalog and `/agents`. It links **no theme page and no get-started page**, and it is not deployed.
5. **Svelte is a second-class citizen in the agent-facing copy.** There is no `get-started/svelte` page. `/agents` and the `components.md` header still say "React and Angular" and "Insert `.react` or `.angular`", even though `.svelte.md` variants exist and answer 200 (for example `/components/button.svelte.md` and `/components/text-field/overview.svelte.md`).

---

## 1. How the agent-facing surfaces work

### 1.1 `.md` mirror of content pages: `apps/doc/src/pages/[...url].md.ts`
- It iterates the `pages` collection (`src/data/pages/**/*.{md,mdx}`) and returns `page.body` **verbatim** as `text/markdown`.
- Consequences:
  - Frontmatter is dropped, so the `description` is lost. That is harmless here because every page has its own `# H1`.
  - MDX top-level syntax is **not sanitized**. Today only `theme/introduction.mdx` uses it: seven `import …` lines plus a `<Code codes={{…}}>` block with three `<…Example client:load />` children. In the mirror the agent sees JSX noise, and the React/Angular/Svelte ThemeProvider example sources are **lost**. Confirmed live: `https://ui.udixio.fr/theme/introduction.md` starts with `import Code from '@/components/Code.astro';`.
  - The function that does this properly already exists: `sanitizeOverviewBody()` in `src/lib/component-markdown.ts` resolves `?raw` imports and inlines sources per framework. `[...url].md.ts` simply does not use it. There are no per-framework variants (`.react.md`) for content pages.
- URL scheme: `/theme/configuration.md`, `/theme/advanced/plugins/tailwind.md`, `/get-started/react.md`, `/agents.md`. Index files collapse, so `theme/advanced/index.mdx` becomes `/theme/advanced.md`.

### 1.2 Component mirrors
- `src/pages/components.md.ts` produces `/components.md`, built by `buildCatalogMarkdown` (`src/lib/component-catalog.ts`). It is a table per category with slug, status, frameworks and description (39 entries, all three frameworks). The header text is stale. Line 69 reads: "React is always available; Angular only where listed". Line 77 reads: "Insert `.react` or `.angular`". Neither mentions Svelte.
- `src/pages/components/[component].md.ts` produces `/components/<slug>.md` (overview + API), and `.../[component]/[view].md.ts` produces `/components/<slug>/overview.md` and `/api.md`. Each comes in per-framework variants (`.react.md`, `.angular.md`, `.svelte.md`) computed by `frameworkVariants()` in `src/lib/component-md-routes.ts`.
- `buildComponentMarkdown` (`src/lib/component-markdown.ts`) does the following:
  - strips MDX;
  - turns each `<Code codes={{react: xSource, …}}>` into labelled fenced blocks of the real example sources;
  - renders API tables from `src/data/api/*.json` (docgen, schemaVersion 5) for React props, Angular inputs/outputs and Svelte props/snippets/attachment;
  - renders the TSDoc tags `@status @category @devx @a11y @limitations`.
- This part is good. It is the strongest agent-facing asset of the site.

### 1.3 `/agents` page: `src/data/pages/agents.mdx` (URL `/agents`, mirror `/agents.md`)
- It describes three routes: (1) the `.md` mirror, (2) the `udixio-ui-usage` plugin, (3) `@udixio/mcp`, which is deprecated.
- It is entirely about **consuming component APIs**. Customization (theme, branding, wrappers) is not mentioned.
- It mentions only React and Angular ("cover React **and** Angular", "Insert `.react` or `.angular`", "for React and Angular").
- It does not link `llms.txt` or `motion-manifest.json`.

### 1.4 `llms.txt`: `apps/doc/public/llms.txt` (branch only, 404 in production)
- It follows the llmstxt.org shape: H1, a blockquote summary, then H2 link lists. See the llmstxt.org proposal, https://llmstxt.org/ (format recalled from the proposal, not re-fetched for this study).
- Sections: **Motion** (29 links, HTML pages, plus `/motion-manifest.json`) and **Components** (catalog `.md` and `/agents`).
- Missing: Get started (React, Angular, and Svelte, which does not exist), all **Theme** pages (configuration, colors, palettes, variants, dark mode, sub-themes, typography, advanced/*), and any "Customization / branding" entry. There is no `llms-full.txt`.
- It is maintained by hand. A test exists (commit 1a8e9fe2 mentions "llms.txt and the side-panel test speak the new page titles"), but nothing generates it from the `pages` collection.

### 1.5 Motion manifest and motion pages
- `src/pages/motion-manifest.json.ts` exposes `@udixio/motion/motion-manifest.json`: verbs, options, presets, tokens and exports. This is excellent machine-readable data (branch only).
- The motion pages are `.astro` (`src/pages/motion/_*.astro`, rendered per framework by `[framework]/motion/[...path].astro`). They have **no `.md` mirror**; llms.txt says so explicitly. To read `/motion/tokens`, an agent has to parse HTML.

---

## 2. Audit per customization topic

Legend: **D** = documented, **P** = partial, **N** = not documented. "Mirror" says whether the content reaches an agent as clean markdown.

| # | Topic | Status | Where (file, then URL) | In `.md` mirror? | Quality / notes |
|---|---|---|---|---|---|
| 1 | `sourceColor` | D | `theme/configuration.mdx` (/theme/configuration) | Yes (raw MDX, clean here) | Hex, `Color`, and context callback `(ctx) => ctx.isDark ? … : …`. Good. |
| 2 | `variant` | D | `theme/variants.mdx` (/theme/variants), `theme/advanced/variants.mdx` | Yes | Five variants with a "Best for" line each. Good for an agent to choose a brand mood. Custom variant API is documented (advanced). |
| 3 | `contrastLevel` | D | `theme/configuration.mdx` | Yes | Range table -1..1. Nothing on when a brand or accessibility requirement calls for 0.5 or 1. |
| 4 | `palettes` (override, add) | D | `theme/palettes.mdx` (/theme/palettes), `theme/configuration.mdx`, `theme/advanced/palettes.mdx` | Yes | `PaletteCallback(context, base)`, hex shorthand, custom palette, and the tokens it generates (`brand`, `on-brand`, `brand-container`…). Good. |
| 5 | `colors` (add, replace, transform via callbacks) | D | `theme/configuration.mdx`, `theme/colors.mdx` § "Adding custom tokens", `theme/advanced/colors.mdx` (/theme/advanced/colors), `packages/theme/README.md` § Customising | Yes | `Color.fromPalette`, tone adjusters (`contrastAgainst`, `onColor`, `avoidBackgroundGap`, `applyToneDelta`, `arbitrateBackgrounds`), callback transform, `afterResolution()` (README only). Rich. **Missing:** a brand recipe answering "my brand hex must appear exactly as `primary`". Palettes ignore tone and tokens re-pick tones, so a brand hex is not reproduced as-is. The fixed-colour path exists in advanced/colors § "A fixed color", but nothing links it to that problem or explains the trade-off (contrast, dark mode). |
| 6 | Colour token reference | P | `theme/colors.mdx` (/theme/colors) | Yes | Surfaces, primary, secondary, tertiary, error, and aliases. **Missing:** the fixed roles (`primaryFixed`, `onPrimaryFixedVariant`…), which the palettes page says are generated. No machine-readable token list (JSON) either. |
| 7 | Dark mode (config + switching) | D | `theme/dark-mode.mdx` (/theme/dark-mode), `theme/configuration.mdx`, `theme/advanced/plugins/tailwind.mdx` | Yes | `darkMode: 'class' \| 'media'`, `darkSelector`, `.dynamic`, generated CSS shown. The **runtime toggle example exists for React only** (with a native `<button>`). There is no Angular or Svelte toggle and no persistence or no-flash (SSR) pattern. `get-started/react.mdx` places `.dynamic` on a `div`, while `dark-mode.mdx` recommends `<body>`, so the guidance is slightly inconsistent. |
| 8 | Sub-themes | D | `theme/sub-themes.mdx` (/theme/sub-themes), `packages/tailwind/README.md` | Yes | Good, including the hue-only algorithm and multi-tenant use. |
| 9 | Runtime `ThemeProvider` | P | `theme/introduction.mdx`, get-started pages, `packages/ui-react` and `packages/ui-svelte` READMEs | **Degraded**: the three-framework example is lost in `/theme/introduction.md` (raw `<Code>`) | The React props table is only in the README. Angular `(load)` and `initialCss` are documented in get-started/angular. Svelte only in the README and the intro sentence. |
| 10 | FontPlugin: families | D | `theme/typography.mdx` (/theme/typography), `theme/configuration.mdx`, `theme/advanced/plugins/font.mdx` | Yes | `fontFamily.expressive` (display, headline) and `fontFamily.neutral` (title, label, body). The page says fonts must be loaded separately and gives a Google Fonts snippet. **Missing:** framework-specific loading (Angular `styles.css`, SvelteKit `app.html`, Next `next/font` integration) and variable fonts. |
| 11 | FontPlugin: type scale overrides | D | same pages | Yes | `fontStyles[role][size]` with partial merge and the `FontStyle` table. **Inconsistency:** typography.mdx documents `lineHeight` "in rem", yet its `body.large` example sets `lineHeight: 1.75` and the reference table says 25px. Responsive scaling via `responsiveBreakPoints` is mentioned only in the tailwind README ("Scales the type ramp per breakpoint"), while configuration.mdx describes it as "adds breakpoints", so the two descriptions conflict. |
| 12 | Typography utilities | P | `theme/typography.mdx` | Yes | The table lists `text-display-lg`… (short sizes). The generated CSS uses `@utility text-display-large` (see `packages/tailwind/src/emit/emitter.spec.ts`), and the site itself uses `text-title-large` and `text-label-large`. **Whether the short aliases exist is unverified.** If they do not, the docs table is wrong. It must be checked before the plugin relies on it. |
| 13 | Tailwind plugin setup | D | `get-started/react.mdx`, `get-started/angular.mdx`, `theme/advanced/plugins/tailwind.mdx`, `packages/tailwind/README.md` | Yes | `@source` lines explained well. **Inconsistent entry points:** docs use `vitePlugin` from `@udixio/theme`; the tailwind README uses `@udixio/tailwind/vite`; the theme README uses `@udixio/theme/vite` with `await vitePlugin()`. There is **no Svelte or SvelteKit setup page**. |
| 14 | Generated utilities: colours | D | `theme/colors.mdx` | Yes | Good. |
| 15 | Generated utilities: **shadows / elevation** | **N** | Only in code: `packages/tailwind/src/emit/shadow.css.ts` (`shadow`, `shadow-1`…`shadow-4`, and the oddly named `box-shadow-5`) | No | An agent cannot know these exist. Elevation levels are not themeable (hardcoded values) and do not map to M3 level names (0–5). |
| 16 | Generated utilities: **state layers** | **N** (only "state layer utilities" in tailwind README) | `packages/tailwind/src/emit/state.css.ts` (`state-layer`, `state-{colorKey}`), `plugins-tailwind/state-group.ts` (`state-group[-name]`, `state-ripple-group[-name]`) | No | A StateLayer **component** page exists (`/components/state-layer`). The utilities a custom branded control needs (hover 8% / press 10% on `--state-color`) are not documented. |
| 17 | **Shape / radius** | **N; not themed** | No theme option. `packages/core/src/lib/styles/*` hardcodes `rounded-[28px]`, `rounded-[40px]`, `rounded-[30px]`, `rounded-[16px]`… (28 arbitrary px radii) plus Tailwind defaults (`rounded-xl`, `rounded-lg`). No `--radius-*` or shape tokens are emitted by `@udixio/tailwind` (grep for radius/shape in `packages/theme/src` and `packages/tailwind/src` finds nothing). | — | The biggest blocker for "depart from the Material look". Today the only lever is per-instance or per-wrapper `className`/`classes` overrides, element by element. That is undocumented, and it also conflicts with the repo rule against hardcoded radii (CLAUDE.md). Some components expose a `shape` prop (button: `rounded`/`squared`; icon-button, split-button, toolbar, date-picker, state-layer), which is a closed set. |
| 18 | **Density** | **N** | Only `navigation-rail` has a `variant` described as "Visual density". No density token or option. | — | Not available, and not documented as unavailable. |
| 19 | Spacing tokens | N | — | — | Tailwind default spacing is used. Nothing says so explicitly (an agent might look for M3 spacing tokens). |
| 20 | **className / classes slot API** | P | Contract: `docs/component-authoring.md` §4 (repo-only, French, authoring audience). Users: one complete section in `text-field.overview.mdx` ("Styling the root and internal elements", examples in 3 frameworks, URL /components/text-field/overview), `get-started/angular.mdx` § "Styling a component" (Angular only), and scattered notes in divider, badge, search, slider and switch overviews. Per component: the **API tables** (`src/data/api/*.json`) list `className` (React), `hostClass` alias `class` plus `classes` (Angular), and `class` plus `classes` (Svelte). The type string carries the element names, e.g. button: `"button" \| "label" \| "icon" \| "stateLayer" \| "touchTarget"`. | Yes (API tables) | Slot **names** are discoverable from the type column, but the elements are **not described** (what is `touchTarget`? what does it render?). Neither the `ClassNameComponent` function form nor the merge order (`tailwind-merge`, consumer last) has a general page; text-field covers it locally. **Inconsistencies:** `divider.overview.mdx` says "`classes` in Angular" for spacing, while the API makes the root string `class` (alias of `hostClass`) and `classes` the per-element object. React `Chip` and React `Tab` list no `className` in their API JSON, while Angular and Svelte expose class inputs (it is unclear whether this is a docgen gap or a real API gap; **unverified**). `menu-submenu` has an extra `triggerClasses`; `state-layer` has `stateClassName`. |
| 21 | **Wrapping a component (branded defaults: default props or classes)** | **N** | Nothing in `apps/doc` or the READMEs (grep for "wrap… component", "default props", "your own component": no hits). `packages/ui-react/README.md` mentions exporting `createUseStyle` / `useControllableState` "for building your own on the same footing", without an example. | — | This is the core of the requested plugin and it is fully undocumented. The pitfalls differ by framework. React: forwarding `ref`, spreading props, merging `className` objects with functions. **Angular**: the wrapper's host also needs `display: contents`; `[class.x]`/`ngClass` on a `udx-*` host do nothing; inputs must be re-declared and forwarded; content projection and outputs must be re-emitted; `hostDirectives` may help (**unverified**). Svelte: `$props()` rest spreading, `$bindable` forwarding, snippets. An agent will improvise all of this. |
| 22 | Motion tokens | D (branch only) | `src/pages/motion/_tokens.astro` (/<fw>/motion/tokens), `packages/motion/README.md` (1,460 lines), `/motion-manifest.json` | **No** (HTML only; the manifest JSON is machine-readable) | Springs (expressive/standard schemes), durations, easings, distances, staggers, the `--udx-motion-scale` document scale. Good content. Not reachable live today. Nothing says how to give a brand a motion personality (`defineTokens({ scheme: 'standard' })` is shown, but there is no "brand motion" guidance). |
| 23 | Component `motion` prop | P | API tables: `motion: ComponentMotion` on badge, button, chip, icon-button, navigation-rail(-item), side-sheet, snackbar, state-layer, tooltip; prose only in `button.overview.mdx` (l.132) and `side-sheet.overview.mdx` (`motion={{ timing: 'spring.slow.spatial' }}`) | API yes; the type is not expanded | `ComponentMotion` (`packages/core/src/lib/interfaces/motion.interface.ts`: `{ timing?: SpringRef \| CurveTiming }`) is **never documented as a type**; the table shows just "ComponentMotion". There is no list of valid `SpringRef` values in the mirror, and no global way to set a default for all components. |
| 24 | Reduced motion | D (branch) | `motion/_accessibility.astro`, per-component notes (switch, search) | Component notes yes, motion page no | Good. |
| 25 | Theme builder | P | `/theme/builder` (`src/pages/theme/builder.astro`) | No | Interactive, with copy hex or var() per token, but **no "export theme.config.ts"**. It is not linked from llms.txt or /agents. |

---

## 3. Gap list ranked by impact on an agent's ability to customize

**P0: blocks "brand beyond the Material look"**
1. **Shape is not themeable, and nothing documents it (#17).** No shape or radius tokens exist, and radii are hardcoded in core styles. Decide whether this is a theme feature to build (M3 shape scale emitted as `--radius-*` / `rounded-*` by `@udixio/tailwind`, read by core styles) or document the per-element override path. Per the user's rule ("docs first, then the plugin"), the plugin cannot teach a capability that does not exist.
2. **No guide to wrapping components with branded defaults in React, Angular and Svelte (#21).** Needed: a doc page such as `/theme/customizing-components` or `/guides/brand-components`, with one wrapper per framework (default props, `className`/`classes` presets, ref/event/content forwarding, the Angular `display: contents` host), plus parity examples under `src/examples/<fw>/` so the `.md` mirror inlines them.
3. **No general page for the `className`/`classes` slot API (#20).** It needs to cover string versus object versus function form, merge order (`tailwind-merge`), slot names per component *with descriptions*, and the per-framework spelling (`className` / `class` + `[classes]` / `class` + `classes`). Today only text-field explains it, and divider contradicts the API.
4. **Production lags the branch.** `llms.txt`, the motion docs and the manifest return 404, and live component docs are older. Any plugin that fetches docs at runtime will read stale or missing content until `feat/anime` ships.

**P1: degrades quality or causes wrong code**
5. **Content `.md` mirror is raw MDX (#1.1).** Apply `sanitizeOverviewBody` (or equivalent) in `[...url].md.ts` and add per-framework variants for pages with `<Code>`. Today `/theme/introduction.md` loses the ThemeProvider examples.
6. **llms.txt omits theme and get-started, and is hand-maintained.** Generate it from the `pages` collection plus the catalog. Add a "Customization" section. Consider `llms-full.txt` (all theme pages concatenated), a widely adopted companion convention (**not re-verified here**).
7. **Svelte missing in agent-facing copy and setup.** There is no `/get-started/svelte`. `/agents`, `components.md` (`component-catalog.ts` l.69 and l.77) and `get-started/introduction.mdx` say React and Angular only, so an agent may conclude that `.svelte.md` does not exist.
8. **Undocumented utilities (#15, #16).** Elevation utilities (`shadow-1..4`, `box-shadow-5`) and state-layer utilities (`state-layer`, `state-{color}`, `state-group-[name]`) are needed to build custom branded controls that feel native. Without them an agent writes raw `hover:bg-primary/10` or arbitrary shadows.
9. **Brand-colour fidelity recipe missing (#5).** Explain that `sourceColor` and palettes keep only hue and chroma and tones are re-picked. Explain how to pin an exact brand hex (fixed `colors` token) and what that costs (contrast, dark mode). A designer's first question will be "why is my button not my brand colour?".
10. **Motion pages are HTML-only (#22, #23).** There is no `.md` mirror. `ComponentMotion` and `SpringRef` are not expanded in the API tables, and there is no "brand motion" guidance (scheme choice, `--udx-motion-scale`).

**P2: inconsistencies and polish**
11. Vite plugin entry point differs across docs and READMEs (`@udixio/theme` `vitePlugin` / `@udixio/tailwind/vite` / `@udixio/theme/vite`) (#13).
12. Typography: rem versus px inconsistency in `lineHeight`, short versus long utility names (`text-display-lg` vs `text-display-large`, **unverified**), and two conflicting descriptions of `responsiveBreakPoints` (#11, #12).
13. The colour token reference lacks the fixed roles (#6). The dark-mode toggle example is React-only and uses a native button (#7).
14. Density and spacing: state explicitly that there is no density system and that spacing is Tailwind's default (#18, #19).
15. Theme builder has no config export and is not linked for agents (#25).
16. `/agents` should cover customization and link `llms.txt`, the motion manifest and the theme pages. It also still says the plugin targets "React and Angular" only.
17. API data gaps: React `Chip` and `Tab` have no `className` in the docgen JSON (to verify). `ComponentMotion` and `ClassNameComponent` are shown as opaque type names.

---

## 4. Implications for the plugin redesign

- Under the maintainer's rule ("the agent draws on the docs but must not become the docs"), items 1–3 and 5–9 are **doc work that precedes the plugin**. The plugin should *link to and fetch* `/theme/*.md`, a future `/guides/brand-components.md`, and the per-framework component `.md` files, rather than embedding the knowledge.
- Machine-readable sources already worth wiring: `/components.md` (catalog), `/components/<slug>.<fw>.md` (API + examples), and `/motion-manifest.json`. Missing equivalents a plugin would benefit from:
  - a **theme manifest**: token names, utilities (colour, type, shadow, state), and `defineConfig` options with types;
  - a **component slot manifest**: per component, its elements with a one-line description, `className` keys per framework, and default props.
  Both can be generated from existing sources (the docgen JSON already carries the element unions; `@udixio/tailwind` emitters know every utility).
- The plugin can rely on the `.md` mirror for components today. For theme pages it must tolerate raw MDX until fix 5 lands. For motion it should read the manifest JSON, not the HTML.

## 5. Sources

- Local files are cited inline (paths relative to `/home/joel/Documents/projets/udixio/ui/components`): `apps/doc/src/pages/[...url].md.ts`, `apps/doc/src/pages/components.md.ts`, `apps/doc/src/pages/components/[component].md.ts`, `apps/doc/src/pages/components/[component]/[view].md.ts`, `apps/doc/src/lib/component-markdown.ts`, `apps/doc/src/lib/component-catalog.ts`, `apps/doc/src/lib/component-md-routes.ts`, `apps/doc/src/content.config.ts`, `apps/doc/public/llms.txt`, `apps/doc/src/data/pages/**`, `apps/doc/src/data/components/*.overview.mdx`, `apps/doc/src/data/api/*.json`, `packages/tailwind/src/emit/{shadow,state,font}.css.ts`, `packages/tailwind/src/plugins-tailwind/state-group.ts`, `packages/core/src/lib/styles/*`, `packages/core/src/lib/interfaces/motion.interface.ts`, `packages/*/README.md`, `docs/component-authoring.md`.
- Live checks with curl on 2026-12-01 against https://ui.udixio.fr:
  - 200: `/components.md`, `/components/button.react.md`, `/components/button.svelte.md`, `/components/text-field/overview.svelte.md`, `/theme/introduction.md`, `/theme/configuration.md`, `/agents.md`, `/theme/builder`.
  - 404: `/llms.txt`, `/llms-full.txt`, `/motion.md`, `/motion-manifest.json`, `/motion/tokens`, `/react/motion/tokens`, `/get-started/svelte`, `/index.md`.
- llms.txt convention: https://llmstxt.org/ (not re-fetched in this study; the format description is from memory and is marked as such).
