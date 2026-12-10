# Design plugin: continuation plan for Claude Fable

Date: 2026-12-06. Owner: Claude Fable 5.2 (`model: fable`), as the lead of this project. Base: `feat/anime` at
`f9d41242` (motion step 5/8, sub-step 5b merged). Spec: `docs/superpowers/specs/2026-12-05-design-plugin-packaging.md`
("the spec"). Earlier design: `docs/superpowers/specs/2026-12-01-udixio-design-agent-design.md`, step 0 report
`docs/superpowers/reports/2026-12-02-design-agent-step0.md`.

This plan hands the project over: what exists, what was learnt, what the maintainer decided, and the work in order. It is
not a task list to execute blindly: each phase ends on evidence (a run, a review, a test) that decides the next one.

## 1. Goal

The Udixio plugin is the whole of the help an AI agent gets to build brand-true pages and screens with Udixio: theme,
motion, components when installed, in React, Angular and Svelte. It must make an agent produce work a visitor would take
for a design studio's, from a one-sentence request, and it must hold on brands and frameworks it was not tuned on.

## 2. Where things are

| What                                                                                                                                         | Where                                                                                                                                                                                   |
| -------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The plugin (phase 1: `design`, `brand`, `references/build.md`, `references/user-gates.md`)                                                   | `plugins/udixio` on `feat/anime`                                                                                                                                                        |
| The tools, `@udixio/design-check` (private, CLI `udixio-design`: doctor, probe, shot, look, lint, copy, theme, check, docs, install-browser) | `packages/design-check`, its README                                                                                                                                                     |
| The lab: harness, protocols, references, reviews                                                                                             | branch `chore/design-agent-step1` (not merged), worktree `.claude/worktrees/design-agent-step1`, folder `experiments/design-agent-step1`                                                |
| Lab harness                                                                                                                                  | `scripts/lab.mjs` (`new --from --with-package`, `run`, `converse` with the Sonnet user simulator, `--plugin-dir`, `--env`), `protocol/user-simulator.md`                                |
| Control run inputs (E0, the Stripe-like brand "Pavexa")                                                                                      | `protocol/e0-brief.md`, `protocol/e0-prompt.md`, `runs-r3/stripe/fresh-base` (untracked kit: theme.config.ts, DESIGN.md, plan.md)                                                       |
| Reviews, newest last                                                                                                                         | `progression/10..19` (lab cycles 1–10), `progression/20..23` (E0, E0-2, E0-3, E0-4)                                                                                                     |
| Reviewer calibration                                                                                                                         | `protocol/maintainer-calibration.md`                                                                                                                                                    |
| Stripe reference (one desktop capture only)                                                                                                  | `references/stripe/shots/home/`                                                                                                                                                         |
| Lab projects                                                                                                                                 | `~/udixio-design-lab/<name>` (outside the repository)                                                                                                                                   |
| Motion package and its specs                                                                                                                 | `packages/motion`, `docs/superpowers/specs/2026-11-28-motion-model-design.md` (the model), `2026-12-03-motion-step5-design.md`, `docs/motion/`, docs pages `apps/doc/src/pages/motion/` |

Last measured result (E0-4, `progression/23-e0-plugin-4/review.md`): fit/quality 8/7 hero, 7/6.5 customers, 7.5/7
tools; 36 min; about $12 (costs in `turns/*.json` are cumulative over a resumed session). The fixes made after E0-4
(section exit by `probe --section`, accept entries printed, form-change gate, tab-height threshold 24 px, `shot --out`
inside the project) have not been run yet.

## 3. What was learnt (do not relearn it)

1. **Detections beat rules.** Every gain came from a tool that reports a defect (empty zone, first screen, touching
   text, covered control, tab jump, theme role like the error) or from a gate that cannot be passed in words. Rules
   added to the instructions were read late or half-followed. When a defect recurs, first ask which tool should have
   reported it.
2. **A gate holds only when it is a file or a tool result.** "Accepted" in `plan.md` was passed in words until the
   signature gate required a still file the user saw, and first-screen stills with the text in place.
3. **One rule, one place.** Two closing rules that disagreed were resolved by the agent toward the weaker one.
4. **Cost is context, then tool waiting.** A long resumed session re-reads its whole context on each request; `npx`
   cost 8 s per call (doctor now prints a fast "run as:" command); an all-width probe took 2 min (now ~50 s).
5. **The AI reviewer and the simulator are proxies.** The reviewer is calibrated on old maintainer comments and was
   never re-checked against the maintainer; the simulator answers from text and never sees the stills.
6. **Quality plateaus near 7–7.5.** Tools remove defects; they do not create the brand's signature, the product views or
   the motion. The plateau is creative, and it needs references and mechanisms, not more rules.
7. **Machine limits.** `/tmp` is a tmpfs with 1M inodes (never node_modules or worktrees there; check `df -i /tmp`
   before a long run); low memory (one browser at a time, tests one file at a time, Nx `--parallel=1`); the account has
   a 5-hour usage limit (a run is ~40 min and ~$12; plan for it, and make runs resumable).
8. **Docs server for the lab.** It serves a static build of `apps/doc`: build `packages/core`, `theme`, `motion`
   and `tailwind` with `npx vite build` in each first (Nx's project graph fails on `@vitest/browser-playwright` in
   this checkout), then `node scripts/docs-server.mjs --docs <repo>/apps/doc` from the lab folder, port 4321.

## 4. Maintainer decisions (do not reopen)

- Docs first: the plugin points to the docs (`design-check docs <path>`), never copies them. Usage knowledge goes in
  `apps/doc`.
- Multi-framework; `@udixio/theme` and `@udixio/motion` required, a `@udixio/ui-*` adapter optional. Two typefaces at
  most. Mechanisms over rules. Material 3 is a guide, not a verdict. The size budget is an alert, not a constraint.
- Nothing is published on `next`; `feat/anime` moves to `main` soon and the first publish follows. The docs base is then
  the public site; until then the lab sets `UDIXIO_DOCS_URL`.
- Browser: system Chrome first, a download only with the user's yes.
- **Motion (2026-12-06):**
  - "Motion last" is right for a few touches. For a motion-led page, motion is designed from the start.
  - The plugin carries all the help an agent needs, a motion skill included.
  - `@udixio/motion` on `feat/anime` is the base from now on. Its API will still change (sub-step 5c removes the old
    model), so the plugin names docs pages and concepts, never API details that the docs already give.
- **Motion tools for generated pages (2026-12-06):** an agent may use every family `@udixio/motion` documents, with
  its Tailwind utilities and tokens; nothing else animates a page (no hand-written `@keyframes` or transitions, no other
  animation library, no 3D). When a page needs what the package lacks or does badly, the agent says so and proposes a
  feature or a change for `@udixio/motion`: it does not work around it with another tool.
- **Order (2026-12-06):** first sections of Stripe and Revolut, then their whole home pages, then the Udixio UI docs
  pages, last other precise pages of Revolut and Stripe (§5).
- Repository rule: before adding, restoring or replacing an animation _in the libraries_, ask the maintainer about the
  engine and the mechanism. For pages an agent builds with the plugin, the engine is `@udixio/motion` only; anime.js
  is not offered to agents (open question Q1 below confirms the rest).

## 5. Order of work (maintainer, 2026-12-06)

The subjects come in this order; the means (phases below) are built along the way, where the subject needs them:

1. **Track 1: the first sections of Stripe and Revolut** (the first three sections of each home page). Phases A to D
   happen here: re-baseline on Stripe (E0-5), the reference capture and the comparative reviewer for both sites, motion as
   a first-class part (Revolut is motion-led: it tests Phase C), then the per-section subagents. Each lab brand stays
   fictional (Pavexa for Stripe; a new brand with a brief and a simulator card for Revolut, from `references/revolut`).
   Recommended frameworks: Stripe in React with `@udixio/ui-react`, Revolut in SvelteKit with theme and motion only, so
   two frameworks and both stack modes are tested from the start.
2. **Track 2: their whole home pages**, every section, compared section by section with the reference, with what only a
   whole page shows: rhythm, repetition between sections, the motion of the whole page, the page pass and its cost.
3. **Track 3: a complete improvement of the Udixio UI docs pages** (`apps/doc`), with the plugin, the maintainer as the
   real user instead of the simulator. Under `apps/doc/AGENTS.md`: every control a Udixio component, the four framework
   readings, mirrors checked on a build. The docs gaps found in tracks 1 and 2 (Phase F) are fixed here at the latest.
   Its exact scope (which pages, design and content) is agreed with the maintainer when the track starts.
4. **Track 4, last: other precise pages of Revolut and Stripe** (pages chosen with the maintainer then, for example a
   pricing page or a product page), including an app-like screen, built in Angular so the third adapter is tested.

After the tracks: Phase G (the rest of the plugin) and Phase H (the bar and the release, after `feat/anime` is on
`main`). The earlier evaluation brands of the spec §5 (the finance brand, the analytics brand, Brindille) are replaced by
this order unless the maintainer asks for them again.

## 5 bis. Phases (the means)

Each phase: a branch per batch (`feat/*`, `fix/*`, `docs/*`, `chore/*`) in its own worktree from the current
`feat/anime`, merged back when verified. Subagents: Haiku (high to max) for implementation, Sonnet (high) for reviews,
Opus (medium) for hard debugging and research, Fable (medium) for design decisions. Write tests with the code.

### Phase A — Re-baseline on the new motion (small, first)

1. Rebuild the dists and the docs server from current `feat/anime` (§3.8), rebuild and pack `design-check`.
2. Read the motion docs as an agent would (`/llms.txt`, the `.md` mirrors of `/<framework>/motion/*`), and list what
   an agent needs and cannot find: this list feeds Phase C and Phase F.
3. Run E0-5 (the E0 commands in the lab README; a lab name never used). Review it like E0-4. It measures the post-E0-4
   fixes and gives the baseline before motion work. No plugin change in this phase.

**Gate:** E0-5 reviewed; cost and time per turn recorded.

### Phase B — An honest reference: compare with the real site

The reviews scored distance to the brief, with one Stripe desktop capture. They never compared idea by idea.

1. **Reference capture** (`chore/*`, lab): the public Stripe home page sections that match the three built ones
   (header+hero, customers, one tool), at 1440, 1280x800, 1024x768, 768 and 390, light, and a motion record (a
   filmstrip or video at 1440 and 390, with and without reduced motion). For evaluation only: nothing of it goes into a
   generated page, and the lab brand stays fictional.
2. **Comparative reviewer** (Sonnet, prompt in `protocol/`): per section, the reference and the run side by side; a
   table of ideas on each side (composition, signature, product views, copy angle, motion), each with its pros and cons;
   a verdict per idea and per section: better, equivalent, worse, with the evidence. Keep the fit/quality scores beside
   it, so the history stays comparable.
3. **Calibration check:** run the comparative reviewer on three pages the maintainer already scored
   (`protocol/maintainer-calibration.md` names them); it must land within 1 point; otherwise fix the prompt, not the bar.
4. Re-review E0-4 and E0-5 with it.

**Gate:** a comparison table for E0-5 the maintainer can read in five minutes. Ask the maintainer for one blind score
(Q3) when it is ready.

### Phase C — Motion as a first-class part of the plugin

Design first (Fable, medium), then implement (Haiku), then review (Sonnet).

1. **Where motion enters the flow.** Understand: ask whether the brand is motion-led (through examples the user likes,
   never adjectives). Shape: each planned section names what its motion explains (an arrival, a change of state, a
   relation between views, the signature's life) or says "none". Brand: the kit gets a motion personality (scheme,
   springs, distances, what moves and what never does), stored where the motion package reads it (find it in the motion
   docs; do not invent a config). Sections: for a motion-led section, motion is part of the ideas and of the wireframe
   (boxes that move), not a last stage; for a light touch, it stays last.
2. **The `motion` skill** in `plugins/udixio/skills/motion`: triggers on motion requests and is called by `design`. It
   maps an intent to the docs page that answers it (start from `/motion/choosing-an-api` and `/motion/recipes`), says
   how to judge motion (`probe --motion`, `--filmstrip`, reduced motion, dark), and the gate: the mechanism of each
   planned motion is one line in `plan.md`, agreed with the plan (one gate, not a question per animation). Short; the
   docs carry the API.
3. **design-check, motion detections** (tests first): planned motion missing (plan lines vs observed animations per
   section), reduced form missing or identical to the full motion, motion that moves layout (layout shift during an
   animation), too many simultaneous motions in view, a loop that never pauses off screen, and a filmstrip comparison
   output the reviewer and the agent can read as text (positions over time). Reuse `probe-motion`.
4. **Motion proposals:** the `motion` skill tells the agent, when `@udixio/motion` lacks something a page needs or
   makes it awkward, to say so to the user, build the closest documented version, and write a proposal: the need, the
   page and section, what it tried, the API it would want in the four syntaxes. The lab collects them, with every misuse
   seen in a run, in `docs/superpowers/reports/<date>-motion-agent-proposals.md`, ranked by how often and how badly
   pages needed them. Fable reviews them and brings the worth-doing ones to the maintainer; the motion package changes
   only with the maintainer's yes, on its own branch, under the motion specs' rules.
5. Run E0-6 with a motion-led brief variant (the brief's signature already moves; add the motion examples a user would
   give) and review it with the comparative reviewer, motion included.

**Gate:** motion present where the plan asks, judged against the reference's motion, no regression on the stills.

### Phase D — Cost and structure

1. Build each section in a subagent with a clean context (plan, kit, method, the section's log), the main agent keeping
   the plan, the gates and the page pass. Measure against E0-5 on the same brief: target half the cost, no quality loss.
2. One run, resumable after a usage-limit stop (`converse` resumes from the last saved turn).

**Gate:** cost per section and quality side by side with E0-5.

### Phase E — Frameworks and the simulator's eyes

Needed by track 1 (Svelte) and track 4 (Angular), built before each:

1. `design-check`: serving for SvelteKit and Angular, `lint` extractors for Svelte and Angular templates (the neutral
   model exists; spec §2.6), `doctor` on each starter.
2. Starters per framework installed from packed tarballs (step 0's `pack`), each with `design-check` packed.
3. The simulator sees the stills (read access to the stills only), so the signature rounds test convergence, not only
   the process.

**Gate (each track):** every section ≥7, frameworks within 1 point of each other, a comparison table per reference.

### Phase F — Docs (spec phase 2)

Move the two docs-bound lines out of the method (dark cards on a surface container; scrollable Tabs), write
`theme/brand` and `theme/building-components`, the Svelte get-started, the motion-for-a-page guide that Phase A/C found
missing, generate `llms.txt` with a link test, and make `design-check`'s finding→page table cover the new pages.
Follow `apps/doc/AGENTS.md` (every control a Udixio component, the four framework examples, mirrors checked on a build).

### Phase G — The rest of the plugin (spec phase 4)

`refine`, `review`, `migrate`, `component`; retire `plugins/udixio-ui-usage`; update the marketplace and
`apps/doc`'s agents page; measure the trigger rate of each skill on ten prompts.

### Phase H — The bar and the release (spec phase 5)

The maintainer's blind review (one page, two pairs, ~15 min); the success bar of the spec §5; publish
`@udixio/design-check` and the plugin after `feat/anime` is on `main`.

## 6. Questions for the maintainer (ask only these, when the track needs them)

1. **Showcase pieces** (track 1). The product views of these pages (a phone frame, a browser frame, a small bar chart, a
   sparkline, sample customer logos) are redrawn by the agent at every run, and are the weakest parts (generic logos: an
   icon and a name). Three ways: (a) Udixio components in core and the three adapters, maintained like the others;
   (b) copyable recipes in the docs, which the agent adapts; (c) nothing, and the agent improves through references and
   checks. Recommended: (b), revisited if track 2 still shows them weak.
2. **Blind calibration** (end of Phase B, then H). Not a decision: a request for fifteen minutes. The maintainer sees,
   unlabelled, one page and two pairs (a run beside the reference, or two runs), scores each from 1 to 10 and picks the
   better of each pair; the AI reviewer's scores are compared with them, and its prompt is fixed if they differ by more
   than 1 point.

## 7. Working rules for this project

- Talk to the maintainer in French; everything in the repository in English.
- Never weaken a check to pass a run; fix the cause. A reviewer's finding is verified before it is acted on.
- Keep the lab outside the repository's `CLAUDE.md` reach (`--setting-sources project,local`, the isolation check).
- Before each long run: `df -i /tmp`, docs server answering, the pack rebuilt from the branch under test.
- After each run: a review in `progression/NN-*/`, committed on `chore/design-agent-step1`, and the history lines
  extended; record turn costs as differences of the cumulative totals.
- Update the spec only when a decision it records changes; record new maintainer decisions in §4 of this plan.
