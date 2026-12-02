# Design agent, step 0: two brands built end to end — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build two fictional brands and three screens each on today's Udixio packages and today's plugin, with four brand-kit variants, to (1) log every failure as a docs, engine, component or agent-habit gap, (2) let the maintainer choose the brand-kit structure on real files and pages, (3) seed the gallery and the critic's calibration set.

**Architecture:** A self-contained experiment under `experiments/design-agent-step0/`: a consumer-style React + Vite app built from packed tarballs of the workspace packages; one copy of it per run (brand × kit variant × screen), each built by a fresh "subject" agent that knows only the docs, the installed packages and the current plugin; Node scripts that check, capture and compare the runs; a report in `docs/superpowers/reports/`.

**Tech Stack:** Node 24, npm (consumer side), Vite, React 19, Tailwind v4, `@udixio/theme`, `@udixio/tailwind`, `@udixio/motion`, `@udixio/ui-react`, `@udixio/icons-*`, Playwright (root `node_modules`), `@google/design.md@0.4.0`.

**Spec:** `docs/superpowers/specs/2026-12-01-udixio-design-agent-design.md` (§8 step 0, §5.2 the four variants, §1.3 measures). Studies: `docs/superpowers/reports/2026-12-01-design-agent-studies/` (S6 holds the Brindille example and the variant definitions).

## Global Constraints

- Work on a branch `chore/design-agent-step0` in its own worktree, based on `feat/anime`; merge back when the report is approved.
- Everything written in the repository is in English.
- The experiment never edits `packages/` or `apps/`: a gap is logged, not fixed (fixing is Track 1).
- Subjects (the agents building kits and screens) get only: their run directory, the brief, their kit variant, the docs served by the local doc site at `http://localhost:4321` (same paths as `https://ui.udixio.fr`, including the `.md` mirror), the installed `node_modules`, and the `udixio-ui-usage` skills. Reading anything else in the repository (package sources, other runs, other kit variants) is allowed only when they are stuck, and must be logged as a gap.
- Subjects never edit `theme.config.ts` during screen runs; a needed theme change is logged as a gap.
- Subject model: Sonnet 5.5, effort `high`, the same for every run **[Call: subjects stand in for a consumer's agent, not for implementation work; the maintainer may override]**. Tooling tasks (1 to 3): Haiku, effort `high`.
- No invented content in screens: no fake metrics, logos, testimonials or names of real companies; placeholders labelled `[placeholder]`.
- Animation: subjects use only components' own motion and `@udixio/motion` tokens; no new animation mechanism is added to the repository.
- Heavy work runs serially: one dev server and one capture at a time; at most two subject agents at once.
- Gap entries use exactly this shape, one JSON object per line in `experiments/design-agent-step0/log/gaps.jsonl`:
  `{"run":"brindille/v3/today","category":"docs|engine|component|agent-habit","summary":"…","evidence":"url, file:line or check id","workaround":"…|null"}`

## Review Focus

- A tarball install that silently resolves an `@udixio/*` dependency from the npm registry instead of the local tarball (packages depend on each other by exact version) → the install must fail loudly; Task 1 asserts every `@udixio/*` in `npm ls` points to `file:`.
- Dark captures taken before the dark class has been applied, or a run that uses `media` dark mode → Task 3 sets `html.dark` before navigation and asserts the computed `--color-surface` differs between light and dark.
- A subject reading another variant's kit (contamination) → Task 5 creates each run with only its own kit; Task 6's analyst flags any read outside the allowed list from the subject's notes.
- A screen that renders blank because of a runtime error → Task 3 records console errors and fails a capture whose body has no visible text.
- A kit variant that carries different decisions from its siblings (not only a different structure) → Task 4 derives v2 and v4 from v3 and a reviewer checks decision parity before any screen run.

---

### Task 1: The consumer template, built from tarballs

**Files:**
- Create: `experiments/design-agent-step0/README.md` (purpose, layout, how to run each script)
- Create: `experiments/design-agent-step0/.gitignore` (`tarballs/`, `shared/node_modules/`, `runs/**/node_modules`, `**/udixio.generated.css`, `shots/**/*.webm`)
- Create: `experiments/design-agent-step0/scripts/pack.mjs`
- Create: `experiments/design-agent-step0/template/` (`package.json`, `index.html`, `vite.config.ts`, `tsconfig.json`, `theme.config.ts`, `src/main.tsx`, `src/App.tsx`, `src/index.css`)
- Create: `experiments/design-agent-step0/shared/package.json` (same dependencies as the template; the single install every run links to)
- Create: `experiments/design-agent-step0/scripts/new-run.mjs`, `scripts/new-run.test.mjs`

**Interfaces:**
- Produces: `node scripts/pack.mjs` → `tarballs/udixio-<name>-<version>.tgz` for `theme`, `tailwind`, `motion`, `core`, `ui-react`, `icons-rounded-400`; `node scripts/new-run.mjs <brand> <variant> <screen>` → `runs/<brand>/<variant>/<screen>/`, a copy of `template/` with `brands/<brand>/theme.config.ts` copied in, the kit files of `brands/<brand>/kits/<variant>/` copied to the run root, and `node_modules` symlinked to `../../../../shared/node_modules`; exported `createRun({brand, variant, screen, root}): string` (returns the run path).

- [ ] **Step 1:** `pack.mjs` builds each package with `pnpm nx run <project>:build --parallel=1` from the repository root, then `npm pack --pack-destination <experiment>/tarballs` in each package's `dist` (or package root where `dist` holds no `package.json`). Run it; expected: six `.tgz` files.
- [ ] **Step 2:** The template follows `/get-started/react` as published by the local doc site, and nothing else: `theme.config.ts` from `defineConfig` of `@udixio/tailwind` with `outFile: 'src/udixio.generated.css'`; `vitePlugin` from the import the page shows; `@import 'tailwindcss'`, the generated CSS and both `@source` lines in `src/index.css`; `<ThemeProvider>` and the `dynamic` class as the page says; `App.tsx` renders one filled `Button` labelled `Template`. Every place where the page is wrong or ambiguous is logged in `log/gaps.jsonl` with `"run":"template"`.
- [ ] **Step 3:** `shared/package.json` depends on the six tarballs by `file:../tarballs/…` and adds `overrides` mapping every `@udixio/*` to its tarball, so internal exact-version dependencies cannot reach the registry. `npm install` in `shared/`; then `npm ls --all | grep @udixio`; expected: every line ends in a `file:` path. Fail the task otherwise.
- [ ] **Step 4: Write the failing test** `new-run.test.mjs` (`node --test`): `createRun({brand:'fixture', variant:'v2', screen:'s', root: tmp})` with a fixture brand holding `theme.config.ts` and `kits/v2/DESIGN.md`; asserts the run has `theme.config.ts` equal to the brand's, `DESIGN.md` at its root, no other variant's files, and `node_modules` a symlink resolving to `shared/node_modules`.
- [ ] **Step 5:** Run `node --test scripts/new-run.test.mjs`; expected FAIL (module missing). Implement `new-run.mjs`; run again; expected PASS.
- [ ] **Step 6:** Smoke: `node scripts/new-run.mjs template v1 smoke` with a `brands/template/` holding the template's own config, then `npx vite build` in that run; expected exit 0 and a `dist/index.html`.
- [ ] **Step 7: Commit** `chore(experiments): consumer template and run scaffolding for design agent step 0`.

### Task 2: Deterministic checks of a run

**Files:**
- Create: `experiments/design-agent-step0/scripts/check-run.mjs`, `scripts/check-run.test.mjs`, `scripts/fixtures/check/` (one `.tsx`/`.css` file per rule, clean and dirty)

**Interfaces:**
- Produces: `checkRun(runDir: string): Finding[]` where `Finding = {rule: string, file: string, line: number, excerpt: string}`; CLI `node scripts/check-run.mjs <runDir>` writes `<runDir>/check.json` and prints a count per rule. This is the prototype of the plugin's lint (spec §6.4), so rule ids are kept: `literal-color`, `arbitrary-color`, `arbitrary-radius`, `arbitrary-shadow`, `inline-style-visual`, `raw-transition`, `numeric-motion-timing`, `foreign-ui-lib`, `text-button-as-secondary`.

- [ ] **Step 1: Write the failing tests**, one per rule, each asserting the dirty fixture yields exactly one finding with that rule id and line, and the clean fixture none:
  - `literal-color`: `#3a5`, `#33aa55`, `rgb(`, `rgba(`, `hsl(`, `oklch(` in `src/**` (excluding `udixio.generated.css`).
  - `arbitrary-color`: Tailwind classes `(bg|text|border|fill|stroke|ring|outline|from|via|to)-\[(#|rgb|hsl|oklch|color:)`.
  - `arbitrary-radius`: `rounded(-[a-z]+)?-\[`.
  - `arbitrary-shadow`: `shadow-\[`.
  - `inline-style-visual`: a JSX `style={{…}}` containing `color`, `background`, `borderRadius`, `boxShadow`, `fontFamily`.
  - `raw-transition`: CSS `transition:`/`animation:`/`@keyframes`, or classes `transition(-\w+)?`, `animate-\w+`, `duration-\d+`, `ease-\w+`.
  - `numeric-motion-timing`: `motion={{ timing: <number>` or `duration: <number>` inside a `motion` prop.
  - `foreign-ui-lib`: imports from `@mui/`, `@chakra-ui/`, `antd`, `@radix-ui/`, `@headlessui/`, `lucide-react`, `react-icons`, `framer-motion`, `motion/react`.
  - `text-button-as-secondary`: a JSX element whose direct children include a `Button` with `variant="filled"` (or no variant) and a sibling `Button` with `variant="text"`.
- [ ] **Step 2:** `node --test scripts/check-run.test.mjs`; expected FAIL. Implement with regular expressions over files (no parser dependency); `text-button-as-secondary` may use a line-window heuristic (both buttons within the same parent's opening and closing tag, found by indentation) and is reported as advisory.
- [ ] **Step 3:** Run tests; expected PASS. Run the CLI on the smoke run; expected `check.json` with zero findings.
- [ ] **Step 4: Commit** `chore(experiments): deterministic checks for step 0 runs`.

### Task 3: Captures

**Files:**
- Create: `experiments/design-agent-step0/scripts/capture.mjs`, `scripts/capture.test.mjs`

**Interfaces:**
- Consumes: a run directory from Task 1.
- Produces: `captureRun(runDir: string, outDir: string): Promise<CaptureReport>` with `CaptureReport = {shots: string[], consoleErrors: string[], overflowX: {desktop: boolean, mobile: boolean}, surfaceLight: string, surfaceDark: string, blank: boolean}`; CLI `node scripts/capture.mjs <runDir>` writes PNGs to `shots/<brand>/<variant>/<screen>/` and `capture.json` next to them.

- [ ] **Step 1: Write the failing test** against the smoke run: six files named `desktop-light.png`, `desktop-dark.png`, `mobile-light.png`, `mobile-dark.png`, `desktop-light-reduced.png`, `mobile-light-reduced.png`; `surfaceLight !== surfaceDark`; `blank === false`; `consoleErrors` empty.
- [ ] **Step 2:** Run; expected FAIL. Implement: start `npx vite --port 5199 --strictPort` in the run (wait for the URL line, kill on exit); Playwright `chromium` from the repository root `node_modules`; viewports 1440×900 and 390×844; dark by `page.addInitScript` adding `dark` to `document.documentElement.classList` before load (the theme's default `darkMode: 'class'`, `darkSelector: '.dark'`); reduced motion by `page.emulateMedia({reducedMotion: 'reduce'})`; full-page screenshots after `networkidle` and `document.fonts.ready`; `surface*` read from `getComputedStyle(document.documentElement).getPropertyValue('--color-surface')`; `overflowX` = `scrollWidth > clientWidth` on `documentElement`; `blank` = `document.body.innerText.trim() === ''`.
- [ ] **Step 3:** Run; expected PASS. Look at the six PNGs (Read them): light and dark visibly differ.
- [ ] **Step 4: Commit** `chore(experiments): browser captures for step 0 runs`.

### Task 4: Briefs, themes and the four kit variants

**Files:**
- Create: `experiments/design-agent-step0/briefs/brindille.md`, `briefs/halde.md`
- Create: `experiments/design-agent-step0/protocol/kit-author-prompt.md`, `protocol/kit-derive-prompt.md`
- Create (by subjects): `brands/<brand>/theme.config.ts`, `brands/<brand>/kits/v1/` (empty: theme only), `kits/v2/DESIGN.md`, `kits/v3/DESIGN.md` + `kits/v3/design/{voice.md,assets.md,surfaces/*.md}`, `kits/v4/DESIGN.md`
- Create: `experiments/design-agent-step0/log/kit-lint.md`

**Interfaces:**
- Produces: for each brand, three screen ids used by every later task: Brindille `landing`, `today`, `add-plant`; Halde `landing`, `dispatch`, `new-delivery`.

- [ ] **Step 1: Briefs.** Each brief has: the product and its one job; the audience; three adjectives and three anti-adjectives; references loved and hated (described, no real brand imitated); the real material available (stated as none: placeholders only); the three screens, each with its job and the data it shows (realistic, invented as sample data and labelled so). Brindille: a gardening companion for beginners, warm and calm, close to Material (spec §8 "one near"). Halde: a dispatch tool for a small bike-courier cooperative, dense, sharp, high-contrast, square corners, no shadows, monospaced figures, far from Material (spec §8 "one far").
- [ ] **Step 2: Author the kit (subject run per brand).** `protocol/kit-author-prompt.md` instructs a subject (Global Constraints apply) to write `theme.config.ts` and the v3 kit in the S6 structure (`DESIGN.md` root at most 120 lines with an Index using `@design/…` references; `voice.md`; `assets.md`; one `surfaces/<screen>.md` per screen), using only the theme's documented API, and to log every gap. Dispatch it for Brindille, then Halde (Sonnet, `high`).
- [ ] **Step 3: Derive v2 and v4.** `protocol/kit-derive-prompt.md`: same decisions, different structure. v2 = one `DESIGN.md` of at most 100 lines (decisions that do not fit are dropped, listed in a comment at the end). v4 = one long `DESIGN.md` in the community style: every section of the standard, full token tables copied from the resolved theme (`loader()` of `@udixio/theme`), per-component styling. Dispatch per brand (Sonnet, `high`).
- [ ] **Step 4: Parity review.** A Sonnet reviewer (`high`) compares v2, v3 and v4 per brand and lists any decision present in one and contradicted in another; fix the derived file until none remains.
- [ ] **Step 5: Lint.** For each v2, v3 root and v4: `npx -y @google/design.md@0.4.0 lint <file> --format json`; record findings per file in `log/kit-lint.md`, in particular how 0.4.0 treats the `@design/…` references and any dark values (spec §5.2 hypothesis).
- [ ] **Step 6: Checkpoint with the maintainer.** Create a run `node scripts/new-run.mjs <brand> v1 specimen` whose `App.tsx` shows a specimen (type roles, colour roles, a filled/tonal/outlined/text button row, a card, a text field), capture it, and show the maintainer both brands' specimens in light and dark. Continue only after the maintainer accepts the two themes (or note the requested changes and redo Step 2 for that brand).
- [ ] **Step 7: Commit** `chore(experiments): briefs, themes and the four brand-kit variants`.

### Task 5: The 24 screen runs

**Files:**
- Create: `experiments/design-agent-step0/protocol/builder-prompt.md`
- Create (by script): `runs/<brand>/<v1..v4>/<screen>/` (24 directories)
- Create (by subjects): `runs/…/src/**`, `runs/…/notes.json`

**Interfaces:**
- Consumes: `createRun` (Task 1), the screen ids (Task 4).
- Produces: per run, `src/App.tsx` rendering the screen, and `notes.json` = `{reads: string[], gaps: Gap[], decisions: string[]}` (`Gap` as in Global Constraints).

- [ ] **Step 1: Builder prompt.** `protocol/builder-prompt.md` holds, with placeholders `{run}`, `{brief}`, `{screen}`: the brief's screen section; "read your brand kit if your run has one (`DESIGN.md` and only the files its index names for this screen); the docs are at `http://localhost:4321` (use `.react.md` pages); build the screen in `src/` with Udixio components and theme tokens; build a missing component yourself on the theme tokens; do not edit `theme.config.ts`; record every URL and file you read in `notes.json.reads`, every place you guessed, read package source, or could not do what the kit asked in `notes.json.gaps`, and the composition decisions you made (hero posture, navigation, density, signature) in `notes.json.decisions`; check your screen with `npx vite build` and fix errors; stop when the screen is complete at 390 px and 1440 px". The v1 version omits the kit sentence.
- [ ] **Step 2:** Start the local doc site (`pnpm --dir apps/doc dev`, port 4321) in the background; check `curl -sf http://localhost:4321/components/button.react.md` exits 0.
- [ ] **Step 3:** Create the 24 runs with `new-run.mjs`; assert each run holds exactly its variant's kit files (`ls` per run against `brands/<brand>/kits/<variant>`).
- [ ] **Step 4:** Dispatch the subjects, two at a time, in the order brand → screen → variant, each with the prompt filled for its run (Sonnet, `high`). After each, `npx vite build` in the run must exit 0; a failing run is recorded as such, not repaired.
- [ ] **Step 5: Commit** `chore(experiments): the 24 step 0 screen runs` (sources and `notes.json` only).

### Task 6: Checks, captures and the gap log

**Files:**
- Create: `experiments/design-agent-step0/scripts/collect.mjs` (runs `check-run` and `capture` over every run serially, appends subjects' `notes.json.gaps` to `log/gaps.jsonl`, writes `log/summary.json` = per run: findings per rule, capture flags)
- Create: `experiments/design-agent-step0/protocol/analyst-prompt.md`
- Modify: `experiments/design-agent-step0/log/gaps.jsonl`

- [ ] **Step 1:** `node scripts/collect.mjs`; expected: 24 `check.json`, 24 `capture.json`, 144 PNGs under `shots/`, `log/summary.json`.
- [ ] **Step 2: Analyst pass.** Per brand, a Sonnet subagent (`high`) reads each run's code, `notes.json`, `check.json` and screenshots against the brief and the kit, and appends `agent-habit` gaps (a kit rule ignored, a generic composition, `text` as secondary, invented content, a read outside the allowed list) and any missing `docs`/`engine`/`component` gaps, with evidence. It also tags each run's screenshots as a calibration candidate: `good` / `flawed: <rule>`.
- [ ] **Step 3:** Deduplicate `gaps.jsonl` into `log/gaps-by-category.md`: per category, each distinct gap once with its count, runs and evidence, ranked by count.
- [ ] **Step 4: Commit** `chore(experiments): checks, captures and gap log of step 0`.

### Task 7: Blind comparison of the kit variants

**Files:**
- Create: `experiments/design-agent-step0/scripts/review-page.mjs`, `review/index.html` (generated), `review/key.json` (generated, not shown on the page)
- Create: `experiments/design-agent-step0/protocol/judge-prompt.md`, `log/judge.json`

- [ ] **Step 1:** `review-page.mjs` writes one section per brand × screen showing the brief's screen paragraph and the four variants' `desktop-light.png` and `mobile-light.png` in a shuffled order labelled A to D (seeded shuffle, key saved to `key.json`), with a dark toggle swapping to the dark shots, and per section two inputs: rank A–D for "fits the brief" and for "quality".
- [ ] **Step 2: Judge.** An Opus subagent (`medium`) gets the same page content (images and brief text, no key) and returns rankings in `log/judge.json` with one sentence per ranking naming the visible reason.
- [ ] **Step 3: Checkpoint with the maintainer.** Open `review/index.html` for the maintainer; collect their rankings into `log/maintainer.json`.
- [ ] **Step 4: Commit** `chore(experiments): blind comparison of the kit variants`.

### Task 8: The step 0 report

**Files:**
- Create: `docs/superpowers/reports/<date>-design-agent-step0.md`
- Modify: `docs/superpowers/specs/2026-12-01-udixio-design-agent-design.md` (§5.2 only: the chosen structure, once the maintainer decides)

- [ ] **Step 1:** Write the report: protocol in ten lines; the rankings (maintainer, judge, agreement); per variant what changed in the screens (from `notes.json.decisions` and the shots); the gap backlog by category with counts, the top ten for Track 1; DESIGN.md 0.4.0 lint findings; the template's setup gaps; calibration candidates (good and flawed) and gallery candidates; recommendation on the kit structure with its evidence; what step 0 could not show.
- [ ] **Step 2:** Present the report to the maintainer; record their decision on the kit structure in spec §5.2.
- [ ] **Step 3: Commit** `docs(superpowers): the report of design agent step 0`; merge `chore/design-agent-step0` into the maintainer's current branch (preserving their uncommitted changes, per `CLAUDE.md`).
