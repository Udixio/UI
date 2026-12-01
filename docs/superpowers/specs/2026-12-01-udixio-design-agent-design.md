# Udixio design agent: brand-true UI on the theme engine and the motion package

Date: 2026-12-01. Branch: `docs/design-agent-spec`, from `feat/anime`. Status: design, nothing coded.

Tags: **[Decided]** settled with the maintainer in the brainstorm of 2026-12-01; **[Call]** a choice of this spec the
maintainer can overturn; **[Builder]** left to whoever plans and builds it; **[Hyp]** an assumption to check first.

Evidence, in `docs/superpowers/reports/2026-12-01-design-agent-studies/`: `01-standards.md` (S1),
`02-evidence.md` (S2), `03-docs-audit.md` (S3), `04-plugin-mechanics.md` (S4), and `05-fable-challenge.md` (S5),
an adversarial review of the first version of this spec whose points the maintainer accepted unless stated otherwise.

---

## 1. Intent

AI agents write competent UI code, but their designs converge: the same hero, the same three cards, the same gradient,
and new clichés once the old ones are banned (S2, S4). Community skills (Hallmark, Impeccable, Anthropic's
frontend-design and about fifteen others, S1/S2) fight this with prose rules, linters and screenshot loops, on raw CSS
with no design system.

Udixio has what they lack: a theme engine that computes a complete, contrast-safe colour system and type system from a
few brand inputs, and a motion package with tokens. The goal is an agent plugin that **turns any brand into a design
system on `@udixio/theme` and `@udixio/motion`, then designs and builds screens inside it**: good UX/UI, true to
the brand, as close to or as far from Material as the brand wants. **[Decided]**

### 1.1 What is strict and what is optional **[Decided]**
- **Strict: `@udixio/theme` (with `@udixio/tailwind`) and `@udixio/motion`.** The plugin requires them. Knowing
  exactly what they can do is what lets it give precise guidance.
- **Optional: `@udixio/ui-*` components.** A base to start from, not a requirement. A project may use them, wrap
  them, or build its own components on the theme and motion tokens. A missing component is simply created.
- **Material 3 is a structural guide, not a verdict.** Its guidance belongs to the documentation of the Udixio UI
  components that implement it. The plugin never explains how to use `Button` in a project that does not use Udixio's
  `Button`; it loads a component's guidance only when the project uses that component.

### 1.2 Who it serves **[Decided]**
Every kind of user: a designer or a developer with no eye for design; a new project or an existing codebase; React,
Angular or Svelte; arriving with nothing, a few words, a logo, a website, a brand-guidelines PDF or a `DESIGN.md`.
Three interaction modes follow from what the user brings **[Call]** (S5 §2.6): autonomous (no questions, assumptions
stated), guided (two or three directions to pick from), expert (the user supplies values, the agent checks them).

### 1.3 What success looks like
- **Brand fit, as a number**: raters (and a judge model) given N pages and N brand briefs, shuffled, match them. Pages
  that cannot be matched to their brief have failed, whatever their polish (S5 §3.5).
- **Composition differs, not only colours**: two brands with the same request get different hero posture, navigation,
  section order, density and signature (Hallmark's mirror test is about composition, S5 §2.1).
- **Better than the alternatives**: measured against the same agent with no plugin, with Hallmark and with Impeccable.

## 2. Goals, non-goals, anti-goals

Goals
- G1. **Docs first**: if an agent cannot do X because X is undocumented, the doc is fixed before the plugin learns X
  **[Decided]**. Run as a loop driven by observed failures (§8, step 0), not only as an up-front programme (S5 §2.4).
  Evidence: models know a design language about as well as its public documentation states it (S2, ScreenProof).
- G2. One plugin, `udixio`, that replaces `udixio-ui-usage` (retired once this ships) **[Decided]**.
- G3. Brand intake from any starting material, written as a brand kit in the project that later work reads **only as
  far as the task needs** (§5).
- G4. Measurable checks in scripts; a separate, calibrated screenshot critic for the rest; neither claiming more than
  it can know (§6.4).
- G5. A showcase on the doc site that proves it: home page, theme builder, gallery of brands.

Non-goals
- No reimplementation of the theme engine outside `@udixio/theme` **[Decided]**.
- No third font family: two families is a design rule, not a limit **[Decided]**.
- No bundled MCP server; `@udixio/mcp` stays deprecated.
- No support for other theming systems: the plugin is built on Udixio theme and motion **[Decided]**.
- No backward compatibility: the plugin targets the next version only (§3) **[Decided]**.

Anti-goals
- The plugin becoming the documentation **[Decided]**.
- Two sources of truth for the same values **[Decided]**.
- A brand reduced to a skin: same layout, other colours (S5 §2.1).
- A new house style: every brand ending up with the plugin's favourite look.
- Every rule loaded for every task: instructions the task does not need dilute the ones it does.
- Invented content: metrics, logos, testimonials, names.
- Claiming a screen is good from tests or an HTTP 200 (CLAUDE.md), or from a critic that flags clean pages (S5 §2.5).

## 3. Constraints

- Repository rules (`CLAUDE.md`): behaviour, styles and contract once in `@udixio/core`, thin adapters, React the
  reference, parity in Angular and Svelte; Tailwind classes and theme tokens only; English in the repo; every feature
  tested (unit plus browser); checks in a browser in light, dark and reduced motion.
- **Animation**: `@udixio/motion` on WAAPI is the direction. Before adding, restoring or replacing an animation
  (showcase pages included), ask the maintainer about the engine and the mechanism.
- Compatible with `@udixio/motion` as it evolves: the plugin reads its manifest and tokens, never a frozen copy.
- **Next version only, breaking changes accepted** **[Decided]**: the plugin ships with, or after, the first `next`
  publish that carries Tracks 1 and 2. The doc site follows `next` **[Decided]** (it deploys from `main` today,
  `.github/workflows/deploy-doc-vercel.yml`; the change is part of Track 1) **[Hyp]**: "je reste sur next" read as
  "the site documents the next version"; to confirm.
- Cross-harness: Claude Code, Codex, and Cursor/Copilot/Gemini/OpenCode through `npx skills add` and the
  `AGENTS.md` block (S5 §2.6). Codex plugin hooks need trust and manual desktop installs (S4).
- Consumer projects are guaranteed Node, not Python: scripts are Node, zero dependencies (S4).

## 4. Track 1: documentation and data first

### 4.1 The machine-facing surface
- Content pages served through the same sanitising pipeline as component pages, per framework where they have examples
  (S3 gap 5); motion pages get a `.md` mirror **[Builder]** for the mechanism.
- `llms.txt` **generated** from the page collections and the catalog, covering get-started, theme, motion,
  customisation, patterns and components; a test checks every link answers (S3 gap 6).
- `/agents` rewritten for the new plugin and the three frameworks (S3 gap 7).
- **Docs and manifests ship inside the npm packages**, Next.js-style (`node_modules/next/dist/docs`): the agent reads
  the version that is installed; the site is the fallback **[Call]** (S5 §2.6).

### 4.2 Generated manifests (data, not prose)
- **Theme manifest** (`@udixio/theme`/`@udixio/tailwind`): colour tokens and roles, palettes, variants with their
  "best for", type roles, generated utilities (colours, typography, shadows, state layers, shape), config options.
- **Motion manifest**: exists (`motion-manifest.json`); published.
- **Components manifest** (`@udixio/ui-*`, only read when installed): from the TSDoc/docgen pipeline, per component its
  description, status, frameworks, API, `@devx`/`@a11y`/`@limitations`, class slots with a description each, and
  its usage guidance tags (§4.5).

### 4.3 The identity axes: what "leaving Material" means
The definition the plugin, the docs and the builder share (S5 §2.2):

| Axis | Today | This project |
|---|---|---|
| Colour, variant, contrast, palettes, surface tint | Engine | Documented as brand moves (§4.6) |
| Type: two families, 15 styles (weight, size, tracking) | `FontPlugin` | Documented as brand moves; scale contrast is the strongest non-colour lever |
| Shape | 37 arbitrary literals (16 distinct) + 41 Tailwind radii in `packages/core/src/lib/styles` | **Theme axis** |
| Elevation | Six shadow strings, `packages/tailwind/src/emit/shadow.css.ts` | **Theme axis** (cheap) |
| State layer | Three opacities, `packages/tailwind/src/emit/state.css.ts` | **Theme axis** (cheap) |
| Icons | 21 packages: outlined/rounded/sharp × weights | Brand-kit choice, documented |
| Motion temperament | `@udixio/motion` tokens and schemes | Brand-kit choice, documented |
| Density, control height | Literals (`h-12`, `py-4`) | Deferred; documented as not available |

- Shape uses the Material 3 Expressive roles (none to full) set from config, emitted in Tailwind v4's own namespaces
  (`--radius-*`, `--shadow-*`) so agents' Tailwind knowledge applies **[Call]**. The pill radii written as numbers
  for the press morph (`30/40/70px`, `button.style.ts:31-39`) are the `full` role resolved per size, not extra
  tokens; only truly off-scale values (`2px` on the checkbox) need a decision **[Builder]**. Defaults reproduce
  today's radii exactly, proven by a browser comparison of every component before and after.
- Press shape feedback needs no theme option **[Decided]**: a wrapper sets it through the state-aware `className`
  callback, or disables the morph. The wrapping guide (§4.4) shows both.
- Elevation and state-layer values set from config, defaults unchanged.
- `box-shadow-5` renamed in line with `shadow-1..4` (S5 §5).

### 4.4 Building with the theme and motion
- **Customising**: the levers in order of weight: the theme (A to Z); for Udixio UI users, wrappers (default props,
  class slots, the state-aware `className` callback); building your own component.
- **Building your own component on the theme and motion**: the primitives a custom control needs (state layers, focus
  indicator, elevation, shape, type roles, motion tokens, reduced motion), with complete examples in three frameworks.
  This is a first-class path, not a last resort (S5 §2.3): a missing component is created this way.
- **Wrapping a Udixio UI component** per framework, with the traps S3 found (React `ref`/`className` merging;
  Angular host `display: contents`, `[class.x]` on `udx-*` hosts, forwarding; Svelte `$props()`,
  `$bindable`, snippets), class slots per component, and the shape-feedback example.
- **Brand recipes**: exact brand hex and its trade-offs; fonts per framework and bundler; dark-mode toggle with
  persistence and no flash in three frameworks; brand motion temperament; multi-brand with `subThemes` (S5 §2.6).
- Get started with Svelte (S3 gap 7); one Vite plugin import everywhere (S3 row 13); fixes: `text-display-lg` in
  `typography.mdx:25` is wrong (the emitter writes `text-display-large`, `font.css.ts:52`); `lineHeight` units;
  `ComponentMotion` expanded; the `"@udixio/ui"` import on the home page (`index.astro:36`).
- Next App Router: check whether `@udixio/ui-react` needs `'use client'` boundaries, and fix or document it (S5).

### 4.5 Usage guidance for Udixio UI components
Lives in the components' docs and manifest, **not in the plugin** **[Decided]**. Written as **usage decisions**, not a
restatement of Material: when to use and when not; how to choose between variants and the hierarchy between them
(for buttons: filled > tonal > outlined > text; the secondary action next to a filled one is outlined or tonal, text is
lowest emphasis, never "the secondary"); how many per screen; content; what the consumer owes for accessibility; and
what a brand may change and what it must keep. Models know Material 3 and still misapply it (the maintainer's
observation on `text` buttons), so the rules are explicit.
- Source: m3.material.io read in a browser with Playwright (it renders client-side), written in our words, with
  attribution and a link; its licence checked before quoting **[Hyp]** (S5 §2.8).
- Carried as TSDoc tags through the existing docgen so the three frameworks share one source; the checkable ones also
  become review rules (§6.4).

### 4.6 Design guides on theme and motion
Framework-free, component-library-free guidance the plugin points to:
- **Brand moves**: the steering words as theme changes: `bolder`, `quieter`, `warmer`, `more contrast`,
  `softer`, `sharper`, `calmer motion`… each mapped to variant, contrast, neutral chroma, type-scale contrast, a step
  on the shape or elevation scale, the motion scheme. Global, reversible, contrast-checked, shown before and after
  (S5 §3.1). Usable by humans in the builder too.
- **Patterns**: settings, list and detail, dashboard, onboarding and sign-in, forms, empty and error states, marketing
  page; each with its adaptive rule by width and the ways a brand may bend it (S5 §2.1). Material 3 informs them; they
  are guidance, not verdicts.

## 5. Track 2: the brand kit in the consumer project

### 5.1 Layout: a short root, the rest on demand **[Decided]**
```
DESIGN.md                 short, the always-read root: essence of the brand, rules that always apply, and an index
                          saying which file to read for which task. Valid DESIGN.md for the standard's tools.
design/
  colors.md               ┐
  typography.md           │ GENERATED by the theme plugin (§5.2) from the computed theme,
  shape.md                │ always in sync, never hand-edited
  elevation.md            │
  motion.md               ┘ (motion tokens and temperament from the motion config) [Builder]: which package emits it
  composition.md          density, grid, whitespace, navigation model, type usage, imagery policy, the signature
  voice.md                tone and wording
  patterns/<pattern>.md   how this brand bends a pattern of §4.6, written when first needed
  components/<name>.md    a project component or wrapper: when to use it, its variants, its rules
theme.config.ts           the values: the only source of truth for them
```
- Values live in `theme.config.ts` only; the generated files render them, with the reasoning a model needs (roles,
  pairs, what each token is for), not a dump of hexes **[Decided]**.
- Prose files are written by the agent or a human, created when a task first needs them, never all at once.
- The root's index is what makes the split work: "building a form → `patterns/forms.md`, `components/text-field.md`".
- A foreign `DESIGN.md` is intake, translated once into `theme.config.ts` and the prose files **[Decided]**.

### 5.2 The `DESIGN.md` theme plugin **[Decided]**
A plugin of `@udixio/theme` built like the Tailwind plugin, run by the same build and watch:
- writes `design/colors.md`, `typography.md`, `shape.md`, `elevation.md` (and `motion.md` if the motion
  config is reachable from the theme build **[Builder]**);
- maintains the generated token block in the root `DESIGN.md` front matter, leaving the prose untouched;
- exposes `fromDesignMd()` for intake, and the same rendering for the theme builder's export.
- The token block targets the latest released DESIGN.md spec. 0.4.0 has no group for dark values (S5 §2.7) **[Hyp]**,
  tested with the official lint at step 0; fallback: light values in the block, dark documented in `colors.md` as
  computed by the engine. DTCG export through the DESIGN.md CLI rather than our own exporter (S5).

### 5.3 The always-loaded context
`setup` writes an idempotent managed block in `AGENTS.md` (an `@AGENTS.md` import if only `CLAUDE.md` exists). It
holds, **inline**, what every task needs (S5 §2.9; Vercel's winning arm had the index in the file): the packages and
versions, the docs location in `node_modules`, the pointer to `DESIGN.md`, the three rules never broken (theme
tokens only, motion tokens only, checked in a browser), and **a compact index of the project's own components and
wrappers**, one line each. The Udixio UI catalogue is not copied; it is in the installed package's manifest.

## 6. Track 3: the plugin `udixio`

### 6.1 Where things live
- **In the packages** (version-matched, usable by CI and every harness): docs, manifests, the theme plugin of §5.2,
  and a CLI (`udixio` or the existing `udixio-theme` bin, **[Builder]**) for `detect`, `index`, `lint`,
  `design check`.
- **In the plugin**: workflows only: skills, the critic agent, hooks, conventions per framework, the critique rubric.
  Published as a Claude Code plugin, a Codex plugin, and through `npx skills add` with a root Agent Plugins manifest.

### 6.2 Skills **[Call]** (fewer than v1, S5 §4)
- **setup**: detect the project (framework, meta-framework, Tailwind v4, theme, motion, component folders, other UI
  libraries); install and wire theme and motion if missing; write the managed block; offer a CI job running
  `design check` and the lint as a pull request (S5 §3.7); ask consent for hooks.
- **brand**: produce or evolve the brand kit (§6.3).
- **build**: design and build a screen inside the brand kit (§6.4 checks included).
- **refine**: improve or redesign an existing screen, with a preservation gate (links, fields, handlers, headings
  recorded before, checked after); brand moves (§4.6) live here.
- **migrate**: move an existing UI onto theme and motion tokens (and Udixio UI components if the project wants them).
- API lookup of Udixio UI components is passive context (installed docs, manifest), not a skill.

### 6.3 Brand intake
Strongest available material first, asking only what cannot be inferred:
1. A `DESIGN.md`: `fromDesignMd`.
2. An existing product (its code, or a URL read in a browser): computed styles ranked by usage, fonts, radii; inferred
   values marked as inferred.
3. A logo or brand PDF: read by the model; palette from the image (`sourceColorFromImage` exists in the engine's
   dependency, S5 §2.9).
4. Words: audience, the one job of the product, three adjectives, references loved and hated.
5. Real material asked once: logo, photographs, screenshots, real numbers; an imagery policy recorded; placeholders
   labelled, never invented (S5 §3.6).

Then:
- **Two or three directions**, each naming the default it avoids, shown **on the user's own screen** when one exists
  (the theme is computed at runtime in the browser), on a specimen otherwise (S5 §3.3); also as **theme builder links**
  (§7) the user can adjust by eye.
- How far from Material is a choice in the brief.
- **Colour conflicts are negotiated** with the user on the specimen: engine tones; the exact hex kept where it carries
  the brand; the exact hex as a role through the theme API; in the worst case a configured theme (lower
  `contrastLevel`, replaced colour, tone adjuster). The accessibility consequence is stated and recorded in
  `DESIGN.md`; `check` reports it as an accepted exception **[Decided]**.

### 6.4 Building and checking
- Reads the root `DESIGN.md`, then only the files its index names for the task; for each Udixio UI component used,
  its installed guidance. Prefers project components and wrappers, then Udixio UI if installed, then a new component
  on the theme and motion (§4.4).
- Composition is decided before code: a short plan (hero posture, navigation, section order, density, the signature)
  checked against `composition.md` and against the default it avoids.
- **Scripts first** (package CLI `lint`, advisory in the PostToolUse hook once consented): literal colours, arbitrary
  radii/spacing/shadows, raw transitions where a motion token applies, numeric motion timings, a second UI library,
  missing `@source` lines, checkable usage rules from §4.5 (a `text` button as the secondary of a `filled`
  one). Each rule names its doc page and has a fixture.
- **Browser** (S4 §5 ladder): light, dark, reduced motion, desktop and mobile, console errors, overflow, axe if present.
- **Critic** (`ui-critic`, read-only, screenshots + root `DESIGN.md` + rubric): "nothing to change" is a valid
  answer; each finding names an element and the rule it breaks; one prioritised fix per round, at most three rounds;
  the best round is picked by before/after pairs: by the user when present, a pairwise judge otherwise. Calibrated on
  known-good gallery pages, and not on by default until its false-alarm rate is measured (S5 §2.5).
- **Hooks**: no-ops until `setup` records consent (S5 §4). The Stop hook may insist that the scripts and the browser
  pass ran; it never forces a critic round.

## 7. Track 4: the showcase
- **Theme builder**: state in the URL with a short preset code; "copy for agent" and "open from agent" links; logo
  intake (words and URLs come through the agent, the site is static, S5 §2.9); the identity axes of §4.3 and the brand
  moves of §4.6 as controls; export of `theme.config.ts` and the `DESIGN.md` kit through §5.2.
- **Gallery**: several fictional brands, each with **its own composition** for the same job, some close to Material,
  some far, each brand kit downloadable. No real company imitated.
- **Home page**: redesigned to show that range, built with the plugin.
- Visual and motion direction decided with a Fable design pass and the maintainer; every animation's engine and
  mechanism asked first.

## 8. Order
0. **Step 0, the spike** **[Decided]**: two brands, one near Material and one far, React only, current packages and
   current plugin. Every failure logged as a docs gap, an engine gap, a component gap or an agent habit. The log becomes
   Track 1's backlog next to S3; the pages become the first gallery entries and the critic's first calibration set;
   the DESIGN.md 0.4.0 question is settled with the official lint.
1. Track 1 (docs, manifests, identity axes) and the theme plugin of §5.2, in parallel.
2. Usage guidance (§4.5) and design guides (§4.6), component by component and pattern by pattern.
3. The plugin: setup → brand → build → refine → migrate; `udixio-ui-usage` retired at the end.
4. The showcase grows from step 0 on; the home page last.
Each track gets its own plan and branch; this spec is their reference. The docs-first loop continues throughout: when
the agent has to read package source or guess, the eval records it as a gap (S5 §3.4).

## 9. Measuring it
- `claude plugin eval` (text and file graders, no-plugin baseline; no pixels, no custom-code graders, S5 §2.9) on
  React + Vite and Angular first: brand from words; from a logo; add a settings screen; redesign without losing a field.
  Graders: no literal values, wrappers or project components reused, theme changed rather than CSS, checks ran,
  docs gaps hit.
- A separate screenshot harness: brand-fit matching (§1.3) and blind pairwise review, arms: no plugin, Hallmark,
  Impeccable, `udixio`.
- Trigger rate of each skill measured, not assumed.

## 10. Left to the builder
Manifest formats beyond the fields named; the CLI's name and layout; extracting component props in consumer projects
per framework; the lint implementation; the capture script; eval fixtures; skill wording; which package emits
`design/motion.md`; the off-scale `2px` radius; the URL-reading method for intake.
