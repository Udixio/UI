# Udixio design plugin: packaging the tools and the method

Date: 2026-12-05. Branch: `feat/design-plugin`, from `feat/anime`. Status: design, nothing coded.

Follows `2026-12-01-udixio-design-agent-design.md` (the "original spec") and the step 0 report
(`docs/superpowers/reports/2026-12-02-design-agent-step0.md`). It decides how the lab of step 1
(`experiments/design-agent-step1` on `chore/design-agent-step1`: `protocol/plugin-v5.md`, `protocol/section-v9.md`,
`scripts/`, `tools/eslint-plugin-udixio`) becomes something a user installs. Where the two specs differ, this one
wins for Track 3 (the plugin) and for the CLI of the original §6.1.

Tags: **[Decided]** by the maintainer; **[Call]** a choice of this spec; **[Builder]** left to the builder.

## 1. What the lab showed, and what follows

- Step 0: more written rules, less design. Kits with per-screen rules converged and fitted the brief worse.
- Step 1, cycles 7 to 10 (`progression/16..19-*/review.md`): three sections reached fit and quality of 7 and more.
  Every gain traces to a **detection** (`probe` findings such as `empty-zone`, `first-screen-action`,
  `text-touching-clip`, `tab-height-jump`; `lint`; `copycheck`; `theme-check`) or to the **pairwise, coarse-to-fine
  method**. Lines added to the method without a detection were skipped under pressure (the column void survived seven
  cycles until `empty-zone` compared columns). A wrong detection costs as much as a missing one (a probe false positive
  cost 9.5 minutes and the tab labels in cycle 8).
- So the product is, in this order: **the tools, the docs, then short instructions** **[Decided: mechanisms over rules,
  docs first]**. The sorting rule for every sentence of the lab protocols **[Call]**:
  1. measurable on a page or in source: a tool finding, which prints the URL of the docs page that explains it;
  2. true for a human reading the docs with no agent (how Udixio behaves, which token for what): the docs site;
  3. true for one brand only (ribbons, folds, drawn logotypes): that project's `DESIGN.md`, never the plugin;
  4. how an agent should work (order, pairs, gates, honesty): the plugin, kept short;
  5. anything else is deleted.

## 2. The tools: `@udixio/design-check`

### 2.1 Where they live **[Call]**

A new published package, `packages/design-check` (`@udixio/design-check`, bin `udixio-design`), not the plugin
folder and not `@udixio/theme`:

- a package is version-matched with the theme, usable by CI, by humans and by every harness (Codex, Cursor), and
  testable with the repository's test setup; a script inside a plugin is none of these;
- it keeps Playwright and the parsers out of `@udixio/theme`, which every user installs.

The plugin requires only `@udixio/theme` and `@udixio/motion` **[Decided]**: the package is run with
`npx @udixio/design-check <command>`, and is never a required dependency of the project. `doctor` suggests adding it as
a devDependency to pin its version and to use it in CI.

### 2.2 Commands

```
udixio-design doctor                      what is wired and what is missing (see 2.6)
udixio-design probe  [--path /] [--width n] [--dark] [--section n|selector] [--motion] [--filmstrip] [--json]
udixio-design shot   [--path /] [--width n] [--dark] [--section n|selector] [--tabs] [--scale 1|2|3] [--out file]
udixio-design look   [--path /] [--interact] [--sections] [--tabs]
udixio-design lint   [paths]
udixio-design copy   [--path /]
udixio-design theme
udixio-design check  [--path /]           the progressive gate: lint, copy, theme, probe x3, look; stops at the first failure
udixio-design docs   <path>               prints a docs page as markdown (see 3.5)
```

- Common options: `--url <origin>` (2.4), `--project <dir>` (the working directory by default).
- The contract of the lab is kept as it is: findings are lines `FAIL|WARN|INFO <kind> <where>: <detail>`, exit 0 clean,
  1 a FAIL, 2 usage, 3 "the tool itself could not run" (no server, no browser), so that an agent never blames the page
  for a tool failure. New: each kind has a stable id and prints `see <docs URL>` once per kind; `--json` everywhere.
- Captures go to `<project>/.udixio/look/` (the lab's `.look`), which `doctor` offers to add to `.gitignore`.
- Thresholds stay named constants at the top of each module; a project overrides none of them in v1. A finding judged
  wrong is silenced in source with a comment that names the kind and the reason, and is reported as INFO, not dropped.

### 2.3 Port, not rewrite **[Call]**

The modules move file for file to TypeScript in `packages/design-check/src` with their tests (pure logic: unit tests;
page logic: browser tests on static fixture pages, one file at a time, as `CLAUDE.md` asks). The ~7 000 lines of
checks keep their behaviour; the first check of phase 0 is that the package and the lab scripts print the same
findings on the same two projects.

- **Moves**: `probe` and its modules (`probe-page`, `probe-states`, `probe-motion`, `layout-checks`,
  `composition-checks`, `first-screen-checks`, `tab-heights`, `breakpoints`, `filmstrip`), `shot`, `look`,
  `page-checks`, `pixel-contrast`, `page-session`, `check`, `copycheck`, `theme-check`, `lint` with
  `tools/eslint-plugin-udixio`. From step 0's `capture.mjs` only what they import: starting a dev server, launching
  the browser, `scrollThroughPage`. The import of `../design-agent-step0/` disappears.
- **Stays in the lab** (moved to `tools/design-lab`, private, never published): `lab`, `docs-server`, `new-run`,
  `collect`, `capture-reference`, `review-page*`, `review-reference`, `experiment`, `test-root`, and the per-run
  Vite cache directory (a device for runs sharing one `node_modules`).

### 2.4 Serving the user's project

Resolution order, the first that applies:

1. `--url <origin>`: a server the user or the agent already runs. Nothing is started or stopped.
2. `.udixio/design.json`, written by `doctor --write` and editable: `{ "serve": "<command with {port}>", "url": …,
"paths": ["/"] }`.
3. Detection from the project's dependencies and config files:
   | Project                                                                                                              | Command started on a free port        |
   | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
   | Vite (React, Svelte, plain), SvelteKit                                                                               | `vite dev --port {port} --strictPort` |
   | Angular (`angular.json`)                                                                                             | `ng serve --port {port}`              |
   | Next.js                                                                                                              | `next dev -p {port}`                  |
   | Astro                                                                                                                | `astro dev --port {port}`             |
   | The project's own binary is run from its `node_modules/.bin`; the tool waits for HTTP 200 on `--path`, and stops the |
   | server it started, always. Anything else: exit 3 with "pass --url".                                                  |

- **A page, not a project**: the lab assumed one page at `/`. Every browser command takes `--path`; `check` runs on
  each path of `design.json` (default `/`).
- **Sections** are the top-level `header`, `section` and `footer` elements of the page's main flow, as in the lab,
  or a CSS selector. A page with none is probed as one section, with an INFO that says so.
- **Dark** is requested both ways at once (the `.dark` class, or the configured `darkSelector`, and the emulated
  `prefers-color-scheme`), so `darkMode: 'class'` and `'media'` both work.
- **The theme** is loaded in a child process with the `@udixio/theme` the project has installed and its own
  `theme.config.ts` (two realms break `instanceof Color`; known from the Tailwind tests).

### 2.5 The browser **[Call]** (question 3)

- Dependency: `playwright-core` (no browser download, no postinstall).
- The browser is found in this order (the maintainer's decision 3): `UDIXIO_DESIGN_BROWSER` (a path), the system
  Chrome, Chromium or Edge, then a Chromium already in Playwright's cache. None: exit 3 with the one command to run,
  `npx @udixio/design-check install-browser` (it wraps `playwright-core install chromium`). The tool never downloads
  a browser by itself; the agent asks the user first.
- Without a browser, `lint`, `theme` and `docs` still work, and the skills must say that the page was not seen.

### 2.6 What is framework-specific

| Tool                         | Reads                            | React      | Angular  | Svelte                       |
| ---------------------------- | -------------------------------- | ---------- | -------- | ---------------------------- |
| probe, shot, look, copy      | the rendered page                | same       | same     | same                         |
| theme                        | `theme.config.ts`                | same       | same     | same                         |
| breakpoints (probe's widths) | Tailwind variants in source text | same       | same     | same (file extensions added) |
| lint                         | source                           | JSX, today | to build | to build                     |

Lint **[Call]**: the rules stop depending on JSX. Each rule becomes a function over a neutral model, an element with
its tag, its attributes, its class tokens (static and conditional) and its location; one extractor per framework fills
the model:

- JSX and TSX: `@typescript-eslint/typescript-estree` (a dependency), today's `class-sources` logic;
- Angular: `@angular/compiler` **resolved from the project**, on `.html` templates and inline `template` strings
  (`class`, `[class.x]`, `[class]`, `[ngClass]`, host bindings);
- Svelte: `svelte/compiler` **resolved from the project**, on `.svelte` files (`class` strings, arrays and objects,
  `class:` directives).
  Using the project's own compiler adds no dependency and always parses the syntax the project uses. The ESLint runner is
  dropped (our own small runner prints the finding lines); the eight rules and their fixtures are kept, each fixture
  written three times. `no-native-buttons` names the control of the installed adapter (`Button`, `udx-button`) and is
  skipped when no `@udixio/ui-*` is installed, since the components are optional **[Decided]**. Until phase 3 lands,
  `lint` on an Angular or Svelte project prints `INFO lint-unsupported` and exits 0: it never passes silently.
  Other frameworks (Vue, Solid) get the browser tools only; that is stated by `doctor`.

`copy`: the repetition checks (shared 3-grams, words shared by headings) are language-neutral; the word lists
(generic headings, meta copy) exist for French and English and are chosen from `<html lang>`; another language gets
the neutral checks and an INFO.

`doctor` replaces a setup skill **[Call]**: it reports the framework, Tailwind v4, `@udixio/theme` and its Vite
plugin, `@udixio/motion`, an installed `@udixio/ui-*`, another UI or animation library, the serve command it would
use, the browser, the docs base, each line with its docs page. `--write` records `.udixio/design.json`.

### 2.7 New detections owed by the lab

Asked for by cycles 9 and 10 and not built yet; they are part of the port's backlog, each with a fixture:
`pure-black-surface` (a card at 0,0,0 in dark on a surface that is not black; links to the surfaces page of 4),
`empty-zone` from 640 px, every truncated text of a row, the neighbours of a `max-[Npx]` breakpoint.

## 3. The plugin `udixio`

### 3.1 Shape

`plugins/udixio/` with `.claude-plugin/plugin.json`, `.codex-plugin/plugin.json` and `skills/`, listed in
`.claude-plugin/marketplace.json` beside `udixio-ui-governance`. It replaces `udixio-ui-usage` **[Decided]**, which is
deleted in phase 4 (no backward compatibility **[Decided]**). No MCP server, no script, no copy of the docs.
**No hooks and no critic agent in v1** **[Call]**: the skills call `check` themselves, and the calibrated reviewer
exists only in the evaluation (5). Phase 5 measures whether runs end without `check`; only then is a Stop hook added.

### 3.2 Skills and triggers

| Skill       | Triggers on                                                                                          | Does                                                                                                                                  |
| ----------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `design`    | "design / build / make a page, screen, landing, home, dashboard", a one-sentence product description | the whole-page flow of 3.3                                                                                                            |
| `brand`     | "theme, colours, typeface, brand, identity, design system, DESIGN.md, dark mode looks wrong"         | steps 1, 3 and 4 of 3.3 alone: the kit (`theme.config.ts`, `DESIGN.md`, `design/components.md`) and the signature                     |
| `refine`    | "improve, redesign, fix, polish this section / screen", a capture with a complaint                   | the section method of 3.4 on existing code, with a preservation gate (links, fields, handlers, headings listed before, checked after) |
| `review`    | "review, audit, check this UI / this diff", before a pull request                                    | runs `check`, explains each finding from its docs page, reports; edits nothing unless asked                                           |
| `migrate`   | "move from MUI / Bootstrap / hand-rolled CSS to Udixio", literal colours to tokens                   | onto theme and motion tokens first; onto `@udixio/ui-*` components only if the project installs them                                  |
| `component` | wiring a `@udixio/ui-*` component; loads only when one is installed                                  | the installed typings and TSDoc as the source of truth, then `docs components/<slug>.<framework>`                                     |

What becomes of the old skills: `consume-component` → `component` (its three framework convention files move to the
docs, 4); `review-usage` → `review` (the API mistakes it listed are read from the installed typings; the design
findings come from the tools); `migrate-to-udixio` → `migrate`. Every skill starts with `doctor` and stops with a
plain message when theme or motion is missing, pointing to the get-started page of the framework.

Shared files, loaded only when a step needs them: `references/build.md` (3.4), `references/user-gates.md`
(what to ask, what to assume, the missing-facts choice of plugin-v5 step 2).

### 3.3 The working instructions: one flow

`plugin-v5` (the page, with the user) gives the flow. Its steps 5 and 6 were first replaced by `section-v9`'s method
run section by section; since 2026-12-10 the page is built whole and reread in rounds (3.4).

1. **Understand**: v5 step 1 unchanged in substance: at most 7 short questions, each with its default; what the user
   already has comes first and is reproduced before it is improved; main colour, then the differentiating colour,
   never a palette.
2. **Shape**: the section plan in `plan.md` (visitor's question, heading that answers it, what is shown), the main
   action, the signature in the user's words, the missing-facts choice. Exit: the user's yes.
3. **Brand**: `theme.config.ts` in the engine's order (source colour, tertiary, variant), each override with its
   reason; two typefaces at most **[Decided]**; `DESIGN.md` short and generic (step 0); `udixio-design theme` clean
   or its warnings answered. Skipped when a kit exists.
4. **Signature**: built alone, at its place and scale; the user accepts a still before the page depends on it.
5. **Build**: the whole page with a free hand, in page order, in the rounds of 3.4.
6. **Check**: `check` on the whole page; the rhythm between sections read on the full-page pair
   (desktop and phone).
7. **Report**: v5 step 7: what is on the page, every deviation from `plan.md`, every sample item, what the user must
   provide, the last `check` output, and the docs gaps met (anything guessed).

Ground rules kept, in a dozen lines: the user's language for messages and copy, English in files; honest facts, nothing
invented about the company; the tools are the authority on what they check; never report as done what no capture
showed; Udixio motion on WAAPI only **[Decided]**, the mechanism stated to the user before an animation is added;
Material 3 is a guide, not a verdict **[Decided]**; a missing component is built on the theme and motion tokens.
With a user present, steps 2 and 4 wait for their yes. Told to work alone, the agent writes its assumptions in
`plan.md` and goes on (the three modes of the original §1.2 reduce to this).

### 3.4 The build

Changed on 2026-12-10 (maintainer's decision after the ceiling series of the lab). `section-v9` (six stages per
section, a log, a closing probe per section) is replaced by `references/build.md`: the page is built with a free hand
and judged in rounds. A round builds a part with its real content, looks at what a browser shows, writes what a visitor
who decides finds weaker beside the material of a higher level (the company's own pages and media, the sites the user
named, the accepted still), and reworks the largest at its cause, with a capture before and after. The build stops
after three rereads of the whole page that name nothing worth reworking, or after five.

- **Why.** Under the independent reference review (`protocol/reference-review.md`), the seven runs that had none of
  the company's own material, with and without the staged method, got the same verdict, "generic for the trade",
  between 4 and 6 out of 10. The staged build cost 18
  to 22 USD a run (E0-13, E0-14); the free hand cost 7 USD for the same part of the full flow (E0-15) and 7 to 10 USD
  for a whole page built alone (the ceiling series). The total of E0-15 did not fall (24.22 USD against 24.56): the
  simulated client sent the first screen back three times, and each return costs 1 to 5 USD whatever the method.
- **What the plugin aims at.** A credible page of the trade. In the series, only the company's own existing material
  moved the verdict above "generic"; the level above comes from that material and from the user's remarks on the page.
- **Time budgets stay dropped** **[Call]**. They were a lab device to compare cycles, and agents under a budget dropped
  plan items (cycle 7). What bounds the work is the stop rule of the rounds. The lab keeps measuring time and cost as
  information.
- **The appendix "Changes in v3 to v9" does not ship.** Its 27 lines are sorted with the rule of 1:
  | Lines about                                                                                                  | Go to                                              |
  | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------- |
  | ribbons, folds, crops of the signature, drawn logotypes                                                      | the lab brand's `DESIGN.md` (kind 3)               |
  | empty zone, compressed view, tab heights, first screen, truncated or small text                              | already findings (kind 1); the sentence is deleted |
  | dark cards, scrollable Tabs, tabs versus wrapping pills, library controls from the start                     | the docs (4) and a finding that links there        |
  | order of stages, pairs, "keep what plan.md asks for", copy says the gain, a table keeps its facts on a phone | the method, one line each (kind 4)                 |
- Target sizes **[Call]**: `design` at most 120 lines, the build reference at most 100, the others at most 50 each. A
  size above is an alert to review, as for the bundles.

### 3.5 The docs URL **[Call]** (question 2)

The skills name no URL. They call `udixio-design docs <path>` (`docs llms.txt`, `docs theme/colors`,
`docs components/tabs.svelte`), which fetches `<base>/<path>.md`. The base is `UDIXIO_DOCS_URL`, else `docsUrl` of
`.udixio/design.json`, else the public site matching the installed `@udixio/theme` (`https://ui.udixio.fr` for a
release; the `next` site for a prerelease). Reasons: one place knows the address; the lab and the maintainer point it
at a local build; and the lab lost calls at every cycle to refused `curl localhost` commands, which a `node` command
already allowed avoids. Shipping the docs inside the npm packages (original §4.1) is not needed for this and is
postponed.

## 4. What moves into the docs site

Usage knowledge the lab had to put in prompts. Each is written for humans first, and its `.md` mirror is what agents
read; the matching finding links to it.

| Knowledge                                                                                                                                                                                                                              | Page (`apps/doc/src/data/pages/` unless noted)                                                                    |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Choosing a surface: the container ladder; in dark the Udixio variant's `surface-container-lowest` is tone 0, black, by design, so a card sits on a container above `surface`                                                           | `theme/colors.mdx`, new part under "Surfaces"                                                                     |
| From a brand to a theme: source colour, then tertiary for the differentiating colour, then the variant; derive with the `Color` API instead of typing hue and chroma; when an override is justified; a tertiary that reads as an error | new `theme/brand.mdx`, linked from `theme/introduction.mdx`                                                       |
| Harmonised or exact palettes                                                                                                                                                                                                           | exists: `theme/advanced/palettes.mdx`; a short pointer from `theme/palettes.mdx`, and `theme` findings link to it |
| The type scale as a brand stance; every text style defined in the theme, none by hand; two families; loading fonts per framework                                                                                                       | `theme/typography.mdx`                                                                                            |
| Dark mode needs no switch and no script; `class` and `media`                                                                                                                                                                           | `theme/dark-mode.mdx` (mostly there; one usage paragraph)                                                         |
| Building your own control on the theme and motion: state layer, focus indicator, shape, type roles, motion tokens, reduced motion, in three frameworks                                                                                 | new `theme/building-components.mdx` (the original §4.4; needed for "theme and motion alone")                      |
| Tabs: `scrollable` when the tabs do not fit, never wrapping pills; the tab row's background on a coloured field; equal panel heights                                                                                                   | `apps/doc/src/data/components/tabs.overview.mdx` and the TSDoc tags                                               |
| Choosing between button variants; library controls rather than native ones                                                                                                                                                             | the component overviews, through TSDoc (original §4.5)                                                            |
| Reduced motion shows the final state; a loop slows to zero at its turn                                                                                                                                                                 | the motion accessibility and loop pages (check, complete)                                                         |
| The React, Angular and Svelte conventions of `udixio-ui-usage/references`                                                                                                                                                              | the get-started pages; **Get started: Svelte is missing and is written**                                          |
| The plugin, the CLI, the three frameworks                                                                                                                                                                                              | `agents.mdx` rewritten (it still says React and Angular and names the old plugin)                                 |

`public/llms.txt` is a hand-written file today: it is generated from the page collections, with a test that every
link answers (original §4.1), since it is the entry of `docs`. Nothing type-checks `apps/doc`: after each move, grep
it for the names touched.

## 5. Evaluation

**Harness.** `tools/design-lab` (the lab's `lab.mjs`): one Claude Code turn in print mode outside the repository, so
that no `CLAUDE.md` or memory of this repository reaches the agent (its `isolation` command proves it), permissions
scoped. Changes: `--plugin-dir plugins/udixio` loads the packaged plugin instead of a prompt file; the project is a
starter per framework installed from packed tarballs (step 0's `pack`), with `@udixio/design-check` packed the same
way; `UDIXIO_DOCS_URL` points at the local docs build; the allow list is `npx @udixio/design-check` and the project's
build. The prompt is one sentence from a user. A user simulator (Sonnet) answers the agent's questions from the brief
file only, and says yes or gives the brief's correction at the two gates.

**Brands**, none of them the brand the method was tuned on **[Call]** (question 4):

| Run | Brief                                                                                                                     | Stack                            | Why                                                                        |
| --- | ------------------------------------------------------------------------------------------------------------------------- | -------------------------------- | -------------------------------------------------------------------------- |
| E1  | the loud, motion-led finance brand (lab reference `revolut`, fictional name; maintainer's first scores: fit 3, quality 5) | React + `@udixio/ui-react`       | far from the tuning brand in temperament; has a maintainer baseline        |
| E2  | the sober analytics brand (reference `plausible`; fit 6, quality 5)                                                       | SvelteKit, theme and motion only | a quiet brand must not get a loud page; no component library               |
| E3  | Brindille (step 0 brief, no identity given)                                                                               | Angular + `@udixio/ui-angular`   | the agent proposes directions; an app screen ("today"), not a landing page |
| E0  | the tuning brand, React                                                                                                   | control: packaging lost nothing  |

**Reviewer.** A Sonnet reviewer, effort high, given `protocol/maintainer-calibration.md`, the brief, and captures it
takes itself with `shot` (1440, 768, 390, light and dark, each tab), scoring fit and quality out of 10 per section
with one line of evidence each, and classifying every tool WARN as true or false. Before it is trusted on a new brand
it scores three pages the maintainer already scored and must be within 1 point on each; the maintainer then scores one
evaluation page blind, and the same tolerance applies. Outside it, the reviewer's prompt is recalibrated, not the bar.

**Success bar.**

- E1, E2, E3: every section at 7 or more on fit and on quality; the page at 7 or more from the maintainer on the one
  they score; `check` exits 0; nothing of `plan.md` dropped without being reported.
- E0 within half a point of cycle 10 on each section.
- Against the same prompt with no plugin, the maintainer prefers the plugin's page in a blind pair, for E1 and E2.
- E2 and E3 within 1 point of E1: the framework is not what limits the result.
- `design` triggers from the one-sentence prompt in every run; fewer than 1 in 10 tool findings judged false.
- Recorded, not gated: time, cost, refused calls, docs gaps (they feed 4).

## 6. Phases

Each phase is a branch and a plan; heavy checks run serially (`--parallel=1`), one browser test file at a time.

| Phase                   | Delivers                                                                                                                                      | Checks                                                                                                                                                          |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0. The package          | `packages/design-check`: browser tools, `theme`, `check`, `doctor`, `docs`, React `lint`; `--url` and Vite detection; the lab scripts call it | ported tests pass; same findings as the lab scripts on `runs-r3/stripe/fresh-base` and on the cycle 10 project; run by hand on a second, unrelated Vite project |
| 1. The plugin, smallest | `plugins/udixio` with `design`, `brand`, the section method; lab with `--plugin-dir`                                                          | plugin validation; isolation; **E0**; no absolute path, no time budget, no brand-specific line left in the skills                                               |
| 2. Docs                 | the pages of 4, `llms.txt` generated, findings linked, 2.7's detections; the sentences moved are deleted from the skills                      | docs build, link test, pages read in a browser in light and dark; E0 again, no regression                                                                       |
| 3. Three frameworks     | Angular and SvelteKit serving, the neutral lint model and its two extractors, the three starters                                              | fixtures in three syntaxes; `check` runs on each starter; **E2 and E3**                                                                                         |
| 4. The old plugin       | `refine`, `review`, `migrate`, `component`; `udixio-ui-usage` deleted, marketplace and `agents.mdx` updated                                   | trigger rate of each skill on ten prompts; the three old skills' own examples still answered correctly                                                          |
| 5. The bar              | **E1** and the full table of 5, the maintainer's blind review, the hook decision of 3.1                                                       | the success bar; then the first `next` publish of the package and the plugin                                                                                    |

Phase 0 is useful alone (a design gate for CI and for humans). Phases 2 and 3 are independent and may run in parallel.

## 7. Maintainer's decisions (2026-12-05)

1. **Name and publication.** `@udixio/design-check` (bin `udixio-design`) is a public package, but nothing is
   published on `next` for now: `feat/anime` is about to move to `main`, and the first publish follows that move.
   Phase 5's "first `next` publish" becomes "the first publish after the move to `main`".
2. **Docs URL.** No separate `next` docs address: once `feat/anime` is on `main`, the public site is the plugin's
   docs. `udixio-design docs` reads the public site by default; an environment variable or the config file points
   it elsewhere (the lab points it at the local server).
3. **The browser.** Accepted as recommended: system Chrome first, a Playwright download only after the user agrees,
   and without a browser the skills say the page was not seen.
4. **Evaluation.** Accepted as recommended: finance, analytics and Brindille, plus the Stripe control; the maintainer
   scores one page blind and two blind pairs at phase 5 only.
