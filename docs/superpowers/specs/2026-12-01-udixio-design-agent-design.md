# Udixio design agent: brand-true UI from the theme engine, the components and the motion

Date: 2026-12-01. Branch: `docs/design-agent-spec`, from `feat/anime`. Status: design, nothing coded.

Tags: **[Decided]** settled with the maintainer in the brainstorm of 2026-12-01; **[Call]** a choice of this spec the
maintainer can overturn; **[Builder]** left to whoever plans and builds it; **[Hyp]** an assumption to check first.

Evidence: the four studies of 2026-12-01 in `docs/superpowers/reports/2026-12-01-design-agent-studies/`
(`01-standards.md`, `02-evidence.md`, `03-docs-audit.md`, `04-plugin-mechanics.md`), cited below as S1 to S4.

---

## 1. Intent

AI agents now write competent UI code, but their designs converge: the same hero, the same three cards, the same
purple gradient, the same "tasteful" second-order clichés once the first ones are banned (S2, S4). Community skills
(Hallmark, Impeccable, Anthropic's frontend-design and about fifteen others, S1/S2) fight this with prose rules, linters
and screenshot loops, all on top of raw CSS with no design system.

Udixio has what they lack: a theme engine that computes a complete, contrast-safe colour system from a few brand
inputs, a type system, components with a shared contract in three frameworks, and a motion package with tokens. The
goal is an agent plugin that **turns any brand into a Udixio design system and then builds screens inside it**, so the
result is good UX/UI, true to the brand, and as far from the Material look as the brand wants. **[Decided]**

Who it serves: **every kind of user**, not the maintainer alone **[Decided]**: a designer or a developer with no eye
for design; a new project or an existing codebase; React, Angular or Svelte; arriving with nothing, a few words, a logo,
a website, a brand-guidelines PDF, a `DESIGN.md` or design tokens from Figma.

What success looks like:
- Two different brands given the same request get two pages that could not be swapped (the "mirror test", Hallmark).
- A brand that asks to leave Material gets there through the theme and wrappers, not through CSS overrides scattered
  over screens.
- Measured against the same agent without the plugin, in each framework, by blind pairwise review (§9).

## 2. Goals, non-goals, anti-goals

Goals
- G1. The documentation teaches everything the plugin needs: customisation, wrapping, slots, shape, guidelines per
  component. **The docs come first: if an agent cannot do X because X is not documented, the doc is fixed before the
  plugin learns X.** **[Decided]** The evidence backs it: models know a design language about as well as its public
  documentation states it (S2, ScreenProof: 91-99 % on Material 3, 14-46 % on poorly documented systems).
- G2. One consumer plugin, `udixio`, that replaces `udixio-ui-usage` (retired once this ships) **[Decided]**.
- G3. Brand intake that works from any starting material, writes a versioned brand kit in the project, and lets every
  later screen read it.
- G4. Deterministic checks for what can be measured, a separate screenshot critic for what cannot, enforced rather than
  requested (S2: 73 % of agents skip a self-audit they were told to run).
- G5. A showcase on the doc site that proves it: the home page, the theme builder and a gallery of brands built by the
  plugin.

Non-goals
- No reimplementation of the theme engine anywhere outside `@udixio/theme` **[Decided]**.
- No third font family: two families (expressive, neutral) is a design rule of the plugin, not a limit to work around
  **[Decided]**.
- No bundled MCP server; `@udixio/mcp` stays deprecated.
- No copied Material 3 prose: guidelines are written in our words, adapted to Udixio (§4.4).

Anti-goals (a failure even if it technically works)
- A plugin that becomes the documentation: prose living in the plugin and drifting from `apps/doc` **[Decided]**.
- Two sources of truth for the same values (`DESIGN.md` and `theme.config.ts` both holding colours) **[Decided]**.
- A new house style: every brand ending up with the plugin's favourite look.
- Invented content: metrics, logos, testimonials, client names.
- Claiming a screen is good from tests or an HTTP 200; client-only effects only show in a browser (CLAUDE.md).

## 3. Constraints

- Repository rules (`CLAUDE.md`): behaviour, styles and contract once in `@udixio/core`, thin adapters, React the
  reference, parity in Angular and Svelte; Tailwind classes and theme tokens only, no hardcoded radii, spacings or
  colours; English everywhere in the repo; every feature tested (unit plus browser); checks in a browser in light, dark
  and reduced motion.
- **Animation**: `@udixio/motion` on WAAPI is the direction. Before adding, restoring or replacing an animation
  (showcase pages included), ask the maintainer about the engine and the mechanism (§7).
- Everything must stay compatible with `@udixio/motion` as it evolves on `feat/anime`: the plugin reads its
  manifest and tokens, never a frozen copy.
- The plugin targets **the next version only**, with the structure this spec introduces (manifests, `toDesignMd`,
  shape scale). No compatibility with already published versions and no degraded mode: breaking changes are accepted.
  The plugin is released with, or after, the first `next` publish that carries Tracks 1 and 2. **[Decided]**
- Production lags the branch: `/llms.txt`, the motion pages and `/motion-manifest.json` return 404 on
  ui.udixio.fr today (S3 §0). The plugin cannot rely on live URLs that do not exist yet.
- Cross-harness: Claude Code first, Codex second, any `AGENTS.md`-reading agent (Cursor, Copilot, Gemini) through the
  managed block (§5.3). Codex plugin hooks need user trust and only work in manual desktop installs (S4).
- Consumer projects are guaranteed Node, not Python: plugin scripts are Node, zero dependencies (S4).

## 4. Track 1: the documentation first

Every item names the gap from S3. Each lands in `apps/doc` (or the package README it belongs to), reaches the
`.md` mirror cleanly, and is linked from `llms.txt`.

### 4.1 The machine-facing surface
- `[...url].md.ts` serves content pages through the same sanitising pipeline as component pages
  (`sanitizeOverviewBody`), with per-framework variants (`.react.md`, `.angular.md`, `.svelte.md`) where a page
  has framework examples (S3 gap 5).
- Motion pages get a `.md` mirror (they are `.astro` today) **[Builder]** for the mechanism.
- `llms.txt` is **generated** from the page collections and the component catalog, and covers get-started, theme,
  customisation, components and motion (S3 gap 6). A test checks every link answers.
- `/agents` is rewritten for the new plugin, for the three frameworks, and links `llms.txt`, the manifests and the
  plugin (S3 gap 7). The `components.md` header names Svelte.
- A deployment check: production must serve `llms.txt`, the manifests and the motion pages before the plugin release
  points at them **[Call]**. How production follows the branch is the maintainer's decision **[Hyp]** (it lags today).

### 4.2 Generated manifests (data, not prose)
Built from the sources that already exist, published by the doc site and **shipped in the npm packages** so an agent
reads the version that is installed:
- **Theme manifest** (`@udixio/theme` / `@udixio/tailwind`): every colour token and its role, palettes, variants
  with their "best for", the type scale roles, the generated utilities (colours, typography, shadows, state layers,
  shape once §4.3 lands), config options. It closes S3 gaps on shadows, state layers and the token reference.
- **Components manifest** (`@udixio/ui-*`): from the TSDoc/docgen pipeline (`src/data/api/*.json`): per component
  its description, status, frameworks, props/inputs/outputs, `@devx`/`@a11y`/`@limitations`, and **its class
  slots with a one-line description each** (S3 gap 3). Fields modelled on Storybook's component manifest and shadcn's
  registry items, so it reads familiar (S1) **[Call]**.
- `motion-manifest.json` already exists; it gets published (S3 §1.5).

### 4.3 Shape becomes a theme axis
Today 28 arbitrary radii are hardcoded in `packages/core/src/lib/styles` (S3 gap 1), against the repository's own
rule. A brand that wants square, soft or pill-shaped UI has to override every slot of every component.
- `@udixio/theme` gets a **shape scale** with the Material 3 Expressive roles (none, extra-small, small, medium,
  large, large-increased, extra-large, extra-large-increased, extra-extra-large, full) and a way to set it from config; `@udixio/tailwind` emits it as variables and utilities; every
  component style in `@udixio/core` reads the scale instead of a literal. **[Call]** (proposed in the brainstorm,
  not objected to).
- Radii that fall off the scale (`40px`, `70px`, `30px`, `2px`…) become component-level shape tokens whose
  defaults keep today's value and which a theme can set too; per-corner radii (`rounded-e-*`, `rounded-s-*`) map
  each corner to a role. The existing closed `shape` props keep their meaning and resolve through the scale. **[Call]**
  (builder check: snapping to the nearest role would change visuals; keeping literals would defeat the axis).
- Defaults reproduce today's radii exactly: no visual change until a theme sets the scale. A browser comparison of every
  component before and after proves it.
- Elevation and density stay as they are for this project; they are documented as what they are (S3 gaps 8, 18):
  shadows as utilities, density as not available. A later project may make them axes **[Call]**.

### 4.4 Customisation guides
New pages, each with React, Angular and Svelte examples run in the doc site:
- **Customising Udixio**: the three levers in order of weight: the theme (A to Z), wrappers (default props and
  classes), rebuilding a component on `@udixio/core` as the last resort; when to use which.
- **Wrapping a component** per framework, with the traps the audit found (S3 gap 2): React `ref` and `className`
  merging (string or function form); Angular host `display: contents`, `[class.x]` having no effect on a `udx-*`
  host, inputs and outputs to forward; Svelte `$props()` rest, `$bindable` and snippets. The merge order
  (tailwind-merge, consumer last) is stated once.
- **Class slots**: what `className`/`classes` reach, per component, from the components manifest (S3 gap 3), and the
  divider/Chip/Tab inconsistencies the audit found are fixed or explained.
- **Brand recipes**: the exact brand hex as `primary` and its trade-offs (S3 row 5), font loading per framework and
  bundler (Next, Angular, SvelteKit), dark-mode toggles with persistence and no flash in three frameworks (S3 row 7), a
  brand motion personality from the motion tokens (S3 row 22).
- **Get started with Svelte** (missing, S3 gap 7), and the three get-started pages agree on the Vite plugin import
  (S3 row 13).
- Small fixes listed in S3: typography class names (`text-display-lg` vs `text-display-large`, check which exist),
  `lineHeight` units, `ComponentMotion` expanded with its valid values.

### 4.5 Guidelines per component
Each component page gains a **Guidelines** section: when to use it and when not, choosing between its variants, how many
per screen, placement and hierarchy, content and wording, the accessibility it requires from the consumer, and **how far
it can be customised without breaking its meaning** (what a brand may change, what it must keep).
- Source: the Material 3 guidelines (for example `https://m3.material.io/components/buttons/guidelines`), read in a
  real browser with Playwright since the site renders client-side. Written in our own words, adapted to Udixio's
  actual API and to brands that leave the Material look. **[Decided]** (the maintainer asked for it; the rewording is a
  [Call] for licensing reasons).
- Exposed in the `.md` mirror and summarised in the components manifest (`whenToUse`, `whenNotToUse`), so the
  agent picks components by meaning.

## 5. Track 2: the brand kit in the consumer project

What the plugin writes, and how the files relate. **[Decided]** for the split of roles, **[Call]** for the paths.

| File | Role | Who writes it |
|---|---|---|
| `theme.config.ts` | **The values.** Engine inputs: source colour, variant, contrast, added or replaced colours, the two fonts and the type scale, the shape scale. The only source of truth for values. | The agent, through the theme API |
| `DESIGN.md` (Google Labs format, S1) | **The intent.** The brand, its temperament, its audience; why these choices; do's and don'ts; voice and wording; how each wrapper is used; where and why it leaves Material. Its YAML token block is **generated** from the computed theme and marked "generated, do not edit". | Prose: the agent or a human. Tokens: `toDesignMd()` |
| Wrapper components (e.g. `src/components/brand/`, framework-specific) | Brand defaults on Udixio components: default props, classes on slots, motion timing. | The agent |
| `.udixio/components.md` | **Index** of every reusable component the agent may use: Udixio components, the project's wrappers and its own components, each with its import, its props in one line and when to use it. Regenerated, never hand-edited. | The plugin script |
| `AGENTS.md` managed block | Always-loaded pointer: adapter and version, where the docs are, the brand kit files, the non-negotiable rules. | The plugin script |

### 5.1 `DESIGN.md` and the theme
- `@udixio/theme` exports `toDesignMd(api)`, which renders the tokens block (and the DTCG export) from the
  **computed** theme, and `fromDesignMd(text)`, which reads a foreign `DESIGN.md` into theme inputs and intents.
  Logic lives in the package, versioned and tested with the engine; the plugin script loads the project's installed
  `@udixio/theme` and calls them. The theme builder uses the same functions for an "Export as DESIGN.md" button.
  **[Decided]**
- A CLI wrapper (`udixio-theme design export|check`) is optional sugar for humans and CI **[Call]**.
- Values flow one way: `theme.config.ts` → generated tokens in `DESIGN.md`. A foreign `DESIGN.md` (client,
  designer, awesome-design-md) is **intake**, translated once; after that the one-way flow holds. **[Decided]**
- `DESIGN.md` is alpha; `toDesignMd` targets the latest **released** spec (0.4.0 today, S1) and `check`
  validates with the DESIGN.md CLI when available. Motion temperament and voice, which only unreleased `main` has as
  sections, are written as prose sections until a release carries them **[Call]**.

### 5.2 The components index
The maintainer asked whether an index is worth it. The evidence says yes, as a compact always-referenced file rather
than something a skill must remember to read (S1, S4: an `AGENTS.md` docs index reached 100 % against 79 % for skills
in Vercel's evals; S2: building from a component registry gave 95 % design-system compliance). No cross-framework
standard exists (S1), so the format is ours, kept small: one line per component, grouped by origin (brand wrappers
first, then project components, then Udixio). The script builds it from the components manifest and from the project's
own files (exported names, props types where they can be read cheaply) **[Builder]** for the extraction per framework.

### 5.3 The `AGENTS.md` managed block
Idempotent, between markers, written by `setup`; if only `CLAUDE.md` exists, an `@AGENTS.md` import is added
instead of duplicating (S4 §6). It holds: the adapter and its version; "installed typings first, then the version-matched
docs, then `ui.udixio.fr/<path>.<framework>.md`"; the brand kit files; the three rules that are never broken (theme
tokens only, motion tokens only, checked in a browser). This block alone already helps agents that never load the
plugin.

## 6. Track 3: the plugin `udixio`

### 6.1 Shape
```
plugins/udixio/
├── .claude-plugin/plugin.json      .codex-plugin/plugin.json      (one skill tree, two manifests, as today)
├── hooks/hooks.json                (SessionStart, PostToolUse on edits, Stop)
├── scripts/udixio.mjs              (Node, zero deps: detect | index | lint | docs | capture | hook <event>)
├── agents/ui-critic.md             (read-only screenshot critic)
├── references/                     (framework conventions kept from udixio-ui-usage; critique rubric; report contract)
└── skills/
    setup/  brand/  build/  verify/  refine/      + consume-component/ review-usage/ migrate-to-udixio/ (moved in, fixed)
```
The skills, in the user's words:
- **setup**: detect the project (framework and meta-framework, Tailwind v4, existing theme, component folders, other UI
  libraries), install or wire Udixio if missing, write the managed block, the index, `.udixio/agent.json`.
- **brand**: from whatever the user has, produce the brand kit (§6.2).
- **build**: compose a screen or a page inside the brand kit (§6.3).
- **verify**: look at it (§6.4). Called by `build` and `refine`, enforced by the Stop hook.
- **refine**: take an existing screen further or redesign it, with a preservation gate (Hallmark: links, fields,
  handlers and headings recorded before, checked after).
- consume-component, review-usage, migrate-to-udixio: moved from `udixio-ui-usage` with the defects S4 lists fixed.

### 6.2 Brand intake, for every starting point
The script and the skill take the strongest material available, in this order, and ask only for what cannot be
inferred (Impeccable, Hallmark):
1. A `DESIGN.md` or DTCG tokens (Figma variables export, Tokens Studio): `fromDesignMd` / a DTCG reader.
2. An existing product (the project's own code, or a URL): computed styles read in a browser, colours ranked by usage,
   fonts, radii (S1 Landingfolio method); inferred values marked as inferred.
3. Brand guidelines (PDF) or a logo: palette and type read from the file; the logo described, never redrawn.
4. Words only: a short interview (audience, the one job of the product, three adjectives, references loved and hated).

Then, whatever the source:
- The agent proposes **two or three directions** as real Udixio themes (source colour, variant, contrast, fonts,
  shape, motion temperament) rendered on a **specimen page** with real components, in light and dark; the user picks
  (S2: choosing among concrete variants beats written preferences). The user may skip and let the agent choose.
- How far from Material is a choice in the brief, not a default: "close to Material", "own identity", "far from it".
- **When exact brand colours conflict with the engine** (a hex that would not be reproduced as-is, or a pair that
  fails contrast), the agent does not decide alone: it **negotiates a compromise with the user**, showing the
  options side by side on the specimen: the engine's tones; the exact hex kept where it carries the brand (a fixed
  accent, the logo, brand surfaces) with engine tones elsewhere; the exact hex as a role through the theme API. In the
  worst case the theme is configured to accept it (a lower `contrastLevel`, a replaced colour, a tone adjuster): the
  engine already allows this. Whatever is chosen, the accessibility consequence is stated to the user and recorded in
  `DESIGN.md` with its reason, and `check` reports it as an accepted exception rather than an error. **[Decided]**
- The result is written as the brand kit (§5) and checked by `check` (contrast of every token pair computed by the
  engine, not measured on pixels).
- Divergence against the agent's own habits: the direction proposal must name the default it is avoiding, and the
  mirror test is asked of every direction **[Call]**.

### 6.3 Building screens
- Reads `DESIGN.md`, the index and the docs for each component it uses (installed typings win over the live docs, as
  today).
- Prefers, in order: an existing wrapper or project component, a Udixio component, a new wrapper, a rebuild on
  `@udixio/core` flagged as such.
- Honest content: no invented metrics, logos, quotes or names; placeholders are labelled as placeholders.
- Motion: Udixio components' own motion, `@udixio/motion` tokens for the rest, read from the installed manifest;
  reduced motion always handled.
- Quality floor (Vercel guidelines and the three skills studied, S2): focus visible, targets, contrast, responsive down
  to 320 px, every state styled.

### 6.4 Verification
- **Deterministic first** (`udixio.mjs lint`, also run by the PostToolUse hook, advisory): literal colours, arbitrary
  radii and spacings, raw transitions on Udixio components, numeric motion timings, a second UI library next to
  Udixio, missing `@source` lines, Angular class misuse. Each rule names its doc page and has a fixture.
- **In a browser** (ladder, S4 §5): a browser tool already connected, else the project's Playwright through
  `capture`, else ask before downloading one. Light, dark, reduced motion, desktop and mobile widths, console errors,
  horizontal overflow, axe when present.
- **A separate critic**: `ui-critic` sees only the screenshots, `DESIGN.md` and a rubric, and returns a structured
  report. **One prioritised fix per round, at most three rounds, keep the best round** (S2: guided critique +8.7 % to
  +17.8 %; free self-refinement +1.5 % and sometimes worse). On Codex the rubric runs in the main agent.
- **Enforced**: the Stop hook reminds when UI files changed and no verification ran; it blocks at most once per
  session, and a project can turn that off in `.udixio/agent.json` **[Call]**.

### 6.5 Configuration and harnesses
- `.udixio/agent.json` (committed) and `.udixio/agent.local.json` (ignored): hooks on or off, strictness, lint
  ignores with a reason, routes to verify, dev command, component folders.
- Hooks are on by default in Claude Code, silent outside projects that depend on `@udixio/ui-*`, under 50 ms when idle
  **[Call]**. On Codex, `setup` is the onboarding skill and hooks need the user's trust; the managed block and the
  skill-run lint carry the quality when hooks are off.
- Docs resolution order: installed typings and manifests → version-matched docs shipped in the package (if Track 1 ships
  them) → live `.md`. The plugin bundles only a generated docs index, and CI fails when it is stale. **[Call]**

## 7. Track 4: the showcase

The doc site shows the system rather than describing it. **[Decided]** the scope (home page, theme builder, docs);
the rest is open to experiment.
- **Theme builder**: uses the new brand intake ideas (start from words, a logo, a URL), the shape scale, and exports
  `theme.config.ts` and `DESIGN.md` through `toDesignMd()`.
- **A gallery of brands**: the same screen built by the plugin for several invented brands, some close to Material,
  some far from it, each with its brand kit downloadable. Brands are clearly fictional; no real company is imitated.
- **Home page**: redesigned to show this range, built with the plugin itself as its first real test.
- Visual and motion direction for these pages is a design decision: a Fable design pass proposes, the maintainer
  decides, and **every animation's engine and mechanism is asked to the maintainer before it is built** (CLAUDE.md).

## 8. Order and dependencies

1. Track 1 (docs, manifests) and Track 2's `toDesignMd`/`fromDesignMd` can start together.
2. Shape scale (§4.3) before the brand skill relies on shape, and before the gallery.
3. Guidelines per component (§4.5) before `build` claims to pick components by meaning; they can land component by
   component.
4. The plugin, skill by skill: setup → brand → build → verify → refine; `udixio-ui-usage` retired at the end.
5. The showcase last, built with the plugin.
Each track is its own plan and its own branch; this spec is their common reference.

## 9. Measuring it

- `claude plugin eval` cases per framework (React + Vite, Next, Angular, SvelteKit fixtures), each run with and without
  the plugin: brand a blank project from words; from a logo; from a URL; add a settings screen to a branded project;
  redesign a screen without losing a field. Graders: no literal colour, only props that exist, wrappers reused, theme
  changed rather than CSS, verification ran.
- A blind pairwise review of screenshots (with/without plugin, and two brands for the mirror test), small panel; no
  public benchmark covers brand-specific UI on a design system (S2).
- Trigger rate of each skill, measured rather than assumed (S1/S4: skills unused in 56 % of Vercel's runs).

## 10. Left to the builder

The manifest file formats beyond the fields named here; the extraction of props in consumer projects per framework; the
lint implementation; the capture script; the eval fixtures; the wording of the skills; the exact shape scale values that
reproduce today's radii; the URL-reading method for brand intake.
