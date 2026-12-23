# Study 05: Adversarial review of the Udixio design agent direction

Date: 2026-12-01. Reviewer: independent (Fable 5.2). Nothing in the repository was edited.

What I read: the spec, the four studies, `CLAUDE.md`, `plugins/udixio-ui-usage`, and the parts of `packages/theme`, `packages/tailwind`, `packages/core`, `packages/ui-react`, `packages/icons`, `packages/motion` and `apps/doc` that the claims rest on. What I fetched: the DESIGN.md spec (main and tag 0.4.0), the Hallmark and Impeccable READMEs and Hallmark's `SKILL.md`, the Vercel post, the Next.js agents guide, the Claude Code memory and plugin-evals docs, the Agent Plugins spec, and the arXiv pages of the papers the spec leans on.

Paths below are relative to `W` = `/home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-agent-spec`. "Spec" is `W/docs/superpowers/specs/2026-12-01-udixio-design-agent-design.md`; S1 to S4 are the studies in `W/docs/superpowers/reports/2026-12-01-design-agent-studies/`.

---

## 1. Verdict

1. The plumbing is right and I would keep it: docs first, values in `theme.config.ts` with `DESIGN.md` as intent, brand logic in `@udixio/theme`, deterministic checks before any critic, one plugin replacing `udixio-ui-usage`.
2. The design half does not meet the brief. The spec treats a brand as a colour, two fonts, a radius scale and motion timing, so it will produce the same Material screens in different skins. Composition, most of what makes a screen read as Material, and the holes in the component set are left alone.
3. It is ordered as a four-track waterfall whose first visible result comes last, and its critic loop contradicts the evidence it cites. I would start with one brand built end to end, and move agent support out of the plugin and into the npm packages.

---

## 2. Where the direction fails the brief (ranked)

### 2.1 A brand is treated as a theme, so pages stay swappable

**Claim.** Success is "two different brands given the same request get two pages that could not be swapped (the mirror test, Hallmark)" (spec line 30). The brand kit that is supposed to deliver it holds source colour, variant, contrast, two fonts, shape, motion temperament and wrappers (spec §5, §6.2).

**Why it is weak.** Every one of those is material. None says what a page contains, in what order, how dense it is, what leads, or what the visitor remembers. Two brands with different kits will get the same hero, the same three cards and the same settings list, in different colours. The spec's own gallery confirms the reading: "the same screen built by the plugin for several invented brands" (line 285) is a reskin demonstration, which is the thing the mirror test is meant to catch.

**Evidence.**
- Hallmark draws this line itself: "A theme is a material, not a plan: it never says what a page contains or in what order" (README). Its mirror test is about composition, not palette: it runs over "the hero posture, the nav, the footer, the first section, where the action sits" and asks "would a neighbouring prompt in the same category get this exact combination?" (`skills/hallmark/SKILL.md`). The spec borrowed the name and dropped the object.
- The sameness the brief complains about is structural: centred hero, three icon cards, a stock section order (avoid-ai-design's list). A theme engine cannot touch any of it.
- S2's own number cuts the other way here: frontier models answer 91 to 99 % of Material 3 Expressive questions (ScreenProof, Appendix D). An agent on a Material library will default to Material layouts with great confidence.

**What I would do.**
- Add a composition layer to the brand kit, in `DESIGN.md` prose (the format already has Layout, Components and Do's and Don'ts sections): density, grid and whitespace temperament, navigation model, how type is used (scale contrast, weight, case), imagery policy, and one named signature.
- Add a **Patterns** section to the docs before per-component guidelines: settings, list and detail, dashboard, onboarding and sign-in, empty and error states, a marketing page, each with its adaptive rule (rail, bar or drawer by width) and the two or three ways a brand may bend it. This is the docs-first route to "build screens", and it is where "very good UX" lives. Component pages do not carry it.
- Change the gallery from one screen in N skins to N brands each with its own plan for the same job.
- Nuance: on product screens (settings, tables) consistency is a virtue and brand shows through density, type and tone. On marketing pages it shows through composition. The spec makes no distinction between the two and needs one.

### 2.2 "Leave Material" is reduced to corner radius

**Claim.** Shape becomes a theme axis; "elevation and density stay as they are for this project" (spec §4.3, line 125).

**Why it is weak.** Radius is one of several things that make a screen read as Material, and the spec picks the most expensive one while deferring the cheap ones.

**Evidence (repository).**

| Identity axis | State today | Cost to make it a brand lever |
|---|---|---|
| Colour, variant, contrast, palettes | Engine (`packages/theme/src/config/config.interface.ts:18-24`) | None |
| Type: two families, 15 styles with weight, size, tracking | `FontPlugin` (`packages/theme/src/plugins/font/font.plugin.ts`) | None, but the spec only uses the families; the scale itself (weights, tracking, size contrast) is the strongest non-colour lever and is not mentioned |
| Shape | 37 arbitrary radius literals (16 distinct) plus 41 Tailwind-named radii across `packages/core/src/lib/styles` | High: every style file |
| Elevation | Six shadow strings in one file (`packages/tailwind/src/emit/shadow.css.ts:3-15`) | Low: one table to make configurable |
| State layer | Three opacities in one file (`packages/tailwind/src/emit/state.css.ts:24-26`) | Low |
| Icons | 21 packages: outlined, rounded, sharp, each in weights 100 to 700 (`packages/icons/`) | None: a brand-kit choice. The spec never mentions icons |
| Surface tint (the tinted greys that say "Material") | Variant and neutral palette chroma | None: a recipe to document |
| Density and control height | Literals such as `h-12`, `py-4` in styles | High: defer, but say so in the docs |

Two further points on shape:
- The radii the spec calls off the scale are not. `rounded-[30px]`, `[40px]` and `[70px]` are the pill shape written as a finite number per size so the press morph to the squared shape can interpolate (`packages/core/src/lib/styles/button.style.ts:31-39`, same in `icon-button.style.ts:45-47`). They are the `full` role resolved per size. Giving them "component-level shape tokens" (spec lines 119-122) builds a second token layer for an implementation detail. Of the four values the spec lists, only the checkbox's `2px` is really off the scale.
- The spec never mentions `shapeFeedback: 'morph'` (`packages/core/src/lib/interfaces/button.interface.ts:76`). A brand that sets a square scale needs a rule for what a pressed button morphs to. Shape is tied to motion here, so the maintainer has to be asked (CLAUDE.md animation rule).

**What I would do.** Write the identity-axes table into the spec as the definition of "how far from Material". Do elevation, state layer and icons with shape, since they are cheap and the refactor passes through the same files. Use Tailwind v4's own namespaces (`--radius-*`, `--shadow-*`) so agents' existing Tailwind knowledge applies and `design.md export --format css-tailwind` lines up.

### 2.3 Component coverage is never assessed

**Claim.** `build` prefers "an existing wrapper, a Udixio component, a new wrapper, a rebuild on `@udixio/core` flagged as such" (spec line 249); the eval adds "a settings screen" (§9).

**Why it is weak.** `packages/ui-react/src/lib/components` has no Dialog, List, Radio, Select, Top app bar, Navigation bar or drawer, Bottom sheet, Accordion, Avatar or Table. A settings screen needs at least a list, a radio or select and a dialog. The "last resort" will be the common path, and the spec gives it one bullet (line 131).

**What I would do.** List the components each target screen needs against what exists, before planning. Then either schedule the missing ones or make "building a control on core primitives" (state layer, focus indicator, elevation, type) a first-class documented path with its own manifest entry. S3 already found those utilities undocumented (gap 8).

### 2.4 The order is a waterfall and the showcase comes last

**Claim.** Docs and manifests, then shape, then guidelines, then five skills, then "the showcase last, built with the plugin" (spec §8).

**Why it is weak.**
- The maintainer's rule is conditional: "if the agent cannot do X because it is undocumented, fix the docs first". It describes a loop driven by observed failures. The spec turned it into an up-front programme driven by S3, which is an audit by reading. No agent has yet tried to build a brand on Udixio, so nobody knows which gaps bite.
- "Surprise me" is served by the last step of the last track.
- The critic needs calibration examples and `build` needs exemplars (S2 §2.1, §2.4). The gallery is that set, and it is scheduled after the things that need it.

**What I would do.** Step 0, about a week: two brands, one near Material and one far, React only, with today's packages and the current plugin. Log every failure as a docs gap, an engine gap, a component gap or an agent habit. That log replaces S3 as Track 1's backlog and yields the first two gallery entries and the first calibration screenshots. Then run the tracks as planned, with the gallery growing alongside.

### 2.5 The critic loop contradicts the evidence it cites

**Claim.** A screenshot critic gives "one prioritised fix per round, at most three rounds, keep the best round (S2: guided critique +8.7 % to +17.8 %)", and a Stop hook blocks once per session when no verification ran (spec lines 264-268).

**Why it is weak.**
- The quoted gain is for a 14B open model as generator. In the same paper Claude Sonnet 4.5 as generator gains 10.8 % and Haiku 4.5 gains 9.8 %, and only at best-of-cycles, which needs a judge to pick the best round (arXiv 2604.05839, HTML). The spec does not say who picks.
- ScreenProof Table 4: Claude Opus 5.5 flags 62 % of clean real screens and 82 % of clean generated pages. When critiquing against a named brand, frontier models flag 54 to 89 % of clean pages (arXiv 2611.10234, HTML). The spec's critic is a Claude model critiquing against a named brand, obliged to return a fix every round, and the Stop hook makes sure it runs. On a good screen it will usually invent one.
- S2 §2.2 recommended few-shot calibration and a location for every finding. The spec kept neither.

**What I would do.**
- The Stop hook may insist that the deterministic checks and the browser pass ran. It should never force a critic round, and the critic only advises.
- "Nothing to change" is a valid critic answer, and each finding must name an element and the `DESIGN.md` rule it breaks.
- The best round is chosen by before-and-after pairs: the user when there is one, a pairwise judge otherwise. Holistic comparison is what these models do adequately (AUV-Bench, as S2 reports it; I did not re-check that paper).
- Before the critic ships on by default, measure its false-alarm rate on known-good gallery pages and set a threshold.

### 2.6 "Every kind of user" stops at Claude Code and Codex, and agent support sits in the wrong place

**Claim.** Cursor, Copilot and Gemini are served "through the managed block" (spec line 79). Version-matched docs in the package are conditional: "if Track 1 ships them" (line 276). How production follows the branch is left open (line 98).

**Why it is weak.**
- The skills are where brand intake and screen building live. A Cursor or Copilot user gets a paragraph in `AGENTS.md` and none of it. Hallmark installs the same skill tree into Claude Code, Codex, Cursor, OpenCode and Copilot with `npx skills add` (README; S4 marked this unverified, the README confirms it), and Next.js distributes its skills the same way.
- The docs site deploys from `main` only (`.github/workflows/deploy-doc-vercel.yml:5-6`) while the plugin targets `next`. Live docs will describe a different version from the one installed, by construction. This is the failure that got `@udixio/mcp` deprecated.
- "Next version only" holds on release day. Three months later the plugin and the installed packages differ, and any rule or token list held in plugin scripts drifts.
- Next.js already solved this and S4 cites it: docs ship in `node_modules/next/dist/docs/`, the managed block is written by the package's own tooling, and "framework knowledge comes from the bundled docs, not from Skills. Skills cover the tasks that are workflows rather than lookups" (nextjs.org/docs/app/guides/ai-agents).

**What I would do.**
- Decide now that docs and manifests ship inside the packages. The live site becomes the fallback.
- Put `detect`, `index`, `lint`, `design export` and `design check` in the package CLI. `udixio-theme` exists with a single `build` command (`packages/theme/bin/main.ts`). The spec calls this CLI "optional sugar" (line 175); I would make it the engine and keep the plugin for workflows. It then serves CI and every harness, at the installed version.
- Publish the skills through `npx skills add` and a root Agent Plugins manifest as well (S1 recommended the root manifest; the spec dropped it).
- Two user-shaped gaps: Next App Router (I find no `'use client'` in `packages/ui-react/src`, its vite config or `package.json`; S4 line 138 said to check and the spec dropped it, yet Next is an eval fixture), and multi-brand or white-label users, for whom `subThemes` exists and is documented (`apps/doc/src/data/pages/theme/sub-themes.mdx`) but is absent from the spec.
- Name three interaction modes, chosen from what the user brings: autonomous (no questions, assumptions stated), guided (the two or three directions), expert (the designer supplies values and the agent checks).

### 2.7 DESIGN.md at 0.4.0 cannot carry a dual-mode theme

**Claim.** `toDesignMd` targets "the latest released spec (0.4.0 today)" (spec line 178).

**Why it is weak.** The 0.4.0 schema is flat: `colors: <token-name>: <Color>`, each top-level key once, no groups, no `motion` (tag `0.4.0`, `docs/spec.md`). Light and dark sub-maps and motion tokens exist only on unreleased `main`. A Udixio theme is light and dark by construction, so a 0.4.0 token block either drops dark mode or invents names.

**What I would do.** Make this a [Hyp] and test the generated file with `npx @google/design.md lint` before committing to a pin. Emit grouped light and dark when the installed CLI accepts them, and a documented fallback otherwise. Keep the generated block in the front matter only, so ownership is one block at the top. Since the format declares "the tokens are the normative values" and Stitch edits them, `check` should treat a hand-edited token as an incoming change to negotiate. Drop the in-house DTCG exporter: `design.md export --format dtcg` exists.

### 2.8 Per-component guidelines: large cost, small gain for the agent

**Claim.** Every component page gains a Guidelines section rewritten from Material 3, tagged [Decided] (spec §4.5).

**Why it is weak.** The brief says guidelines "could be developed", which is a suggestion. And models already know Material 3 guidance at 91 to 99 %. What they lack is where Udixio differs and what a brand may change. Rewriting Material's prose for 39 API entries buys little for the agent.

**What I would do.** Write only the delta: where Udixio departs from Material, and the "what a brand may change, what it must keep" part, which is new. Carry `whenToUse` and `whenNotToUse` as TSDoc tags through the existing docgen so the three frameworks get them from one source. On licence: m3.material.io states its content is under Apache 2.0 or CC BY 4.0 (search result, not confirmed on the page). If so, the constraint is attribution, and the spec's "reworded for licensing reasons" is the wrong reason.

### 2.9 Smaller failures

- **Components index.** Vercel's 100 % arm had the index inline in `AGENTS.md` (about 8 KB) with the docs on disk. The spec's block points to `.udixio/components.md` (§5.2), which restores the "agent must decide to open it" step the evidence argues against. Inline the project's wrappers and own components, a few lines, and leave the Udixio catalogue to the package manifest.
- **Theme builder intake.** "Start from words, a logo, a URL" (line 283) on a static Astro site: words need a model and a URL needs a server. Only the logo works, and the engine's dependency already does it: `sourceColorFromImage` in `@material/material-color-utilities` 0.3.0.
- **Measurement.** `claude plugin eval` has "no custom-code graders", starts each run "in an empty working directory", defaults to 10 turns and 300 seconds, and grades text and files, not pixels. The screenshot harness is a separate build. Comparing only against "no plugin" is a low bar when the brief opens with Hallmark and Impeccable: add them as arms.

---

## 3. What is missing to make it surprising rather than competent

1. **Steering words that are theme moves.** Impeccable's draw is vocabulary (`bolder`, `quieter`, `distill`), each a playbook that rewrites CSS. On Udixio the same words can be parameter changes: variant, contrast level, neutral chroma, type-scale contrast, a step on the shape scale, the motion scheme. Each is global, reversible, contrast-checked by the engine, and shown before and after. No raw-CSS skill can offer that. Document the moves as a docs page so humans use them in the builder too.
2. **The theme builder as the surface the agent and the human share.** Put the builder's state in the URL (it has none today) and give it a short preset code. The agent proposes its directions as builder links, the user adjusts by eye, and "copy for agent" returns the config. shadcn's `create` and `init --preset` show that people adopt this (third-party write-ups, not verified first hand).
3. **Directions shown on the user's own screen.** `@udixio/tailwind` computes themes at runtime in the browser. For an existing product, show their real screen under the three directions, not a generic specimen. Keep the specimen for blank projects.
4. **The docs-first rule as a running loop.** When the agent has to read package source or guess because the docs did not say, it records a gap. Internally the eval reports gaps per run, so docs sufficiency becomes a number. For users, an opt-in reviewed report drafts an issue. Next.js does this with `experimental.agentFeedback`.
5. **A headline metric for brand fit.** Give raters N pages and N brand briefs, shuffled, and ask them to match. Matching accuracy is the mirror test as a number, for people and for a judge model.
6. **Real material at intake.** The spec bans invented content but offers nothing in its place, and a page of empty frames is a known tell. Ask once for logo, screenshots, photographs and real numbers (Hallmark's pre-flight), record an imagery policy in `DESIGN.md`, and label theme-toned placeholders.
7. **Team setup.** The brief asks to "help the team set them up". `setup` should offer a CI job running `design check` and the lint with annotations, opened as a pull request.

---

## 4. Over-built: cut or defer

- **Hooks on by default with a blocking Stop** (spec lines 267-268, 273). Hallmark and Impeccable both make hooks an explicit choice at install. Make hooks a no-op until `setup` records consent, and never let a block force a critic round.
- **Eight skills.** By the evidence the spec cites, API knowledge belongs in passive context and bundled docs. Drop `consume-component` as a skill, fold `review-usage` into verification, and keep setup, brand, build, refine and migrate.
- **Component-level shape tokens** for 30, 40 and 70 px (see 2.2).
- **Guidelines for every component** (see 2.8).
- **Six intake paths in the first version.** Start with words, the existing project or a URL, and a `DESIGN.md`. A PDF needs no special code, since the model reads it. Defer DTCG and Figma import until someone asks.
- **`.udixio/agent.local.json`** and the strictness settings: wait for a need.
- **The eval matrix.** Four fixtures, five cases, two arms and three runs is 120 agent runs per suite, several needing a dev server and a browser. Start with React on Vite and Angular.
- **Codex hook parity**: plugin hooks there only work in manual desktop installs (S4).

---

## 5. Facts checked

**Wrong or misleading**

| Statement | Finding |
|---|---|
| Spec line 265: guided critique "+8.7 % to +17.8 %" | Figures for a 14B generator. Sonnet 4.5 as generator: +10.8 % at best-of-cycles. S2 gave only the 14B row. |
| Spec line 30: the mirror test, attributed to Hallmark | Hallmark's test compares neighbouring prompts on composition decisions, not two brands on palette. |
| Spec lines 119-122: radii that "fall off the scale" | 30, 40 and 70 px are pill radii written as numbers for the press morph. Only `2px` is off the scale. |
| S3: "28 arbitrary px radii" | 28 counts only all-corner numeric literals. With per-corner ones: 37 arbitrary (16 distinct), plus 41 Tailwind-named radii, also outside any Udixio scale. |
| S3 row 12: `text-display-lg` "unverified" | Settled: the emitter writes `text-${role}-${size}` with `large`, `medium`, `small` (`packages/tailwind/src/emit/font.css.ts:52`), no alias anywhere. The docs table is wrong (`apps/doc/src/data/pages/theme/typography.mdx:25`). |
| Spec line 178: target DESIGN.md 0.4.0 | 0.4.0 has no token groups and no motion, so no standard place for dark mode. |
| Spec line 283: builder starts from words or a URL | Not possible on a static site without a model and a server. |
| S4 and spec line 273: hooks "under 50 ms when idle" | Node's bare start measures 30 to 40 ms on this machine, before reading any file. Treat as a target. |

**Not caught by the studies**
- `apps/doc/src/pages/index.astro:36`: the home page's showcase snippet imports from `"@udixio/ui"`. No workspace package has that name.
- `box-shadow-5` is the odd one out among `shadow-1..4` (`packages/tailwind/src/emit/shadow.css.ts:13`); S3 noted it, the spec does not schedule the fix.

**Confirmed**
- DESIGN.md: 29,252 stars, alpha, releases to 0.4.0 on 2026-07-27, last push 2026-11-18 (GitHub API).
- Standalone Claude Design closes 2026-12-14 and continues inside Claude; the article does not mention DESIGN.md. The answer to the maintainer's question is correct: DESIGN.md is not made obsolete.
- Vercel: 53, 53, 79 and 100 %, skill never invoked in 56 % of cases. The post gives no model and no sample size.
- ScreenProof: the documentation sentence and the 91 to 99 % figure. VISTA: 44.5 %, 73.0 %, 8.3 %. RubSE and the vibe-design paper exist as described.
- `claude plugin eval` exists (Claude Code 2.1.269 or later) with a no-plugin baseline.
- Claude Code reads `AGENTS.md` only when no `CLAUDE.md` is on the path (2.1.277 or later), so the spec's `@AGENTS.md` import handling is right.
- Agent Plugins 1.0 exists and covers skills and MCP only.
- Next.js ships docs in the package and writes a managed block.

**Not verified by me**
- The Material 3 Expressive corner scale: the page renders client-side. The role names in spec lines 115-116 match my recollection.
- The Material 3 licence (search snippet only).
- MUI's four skills and CoreUI's nine (a blog and a pull-request title).
- The Codex documentation claims in S4.

---

## 6. What I validate as-is

- **Docs first**, and the reading of ScreenProof behind it.
- **`theme.config.ts` holds values, `DESIGN.md` holds intent**, one-way flow, foreign `DESIGN.md` as intake only.
- **`toDesignMd` and `fromDesignMd` in `@udixio/theme`**, with the theme builder reusing them.
- **Brand colour conflicts are negotiated** on a specimen, with the accessibility consequence recorded and reported as an accepted exception (§6.2). This is the best-specified part of the spec.
- **Two font families as a rule**, and no third.
- **Deterministic lint before any critic**, each rule naming its doc page.
- **No bundled MCP server**; `@udixio/mcp` stays deprecated.
- **Node scripts with zero dependencies.**
- **Shape as a theme axis**, in principle. It is the right first engine change; my objection is to doing it alone.
- **The fixes to the machine-facing docs**: sanitised `.md` mirrors for content pages, a generated `llms.txt`, a Svelte get-started page, published manifests.
- **Two or three concrete directions** over written preferences, and naming the default being avoided.
- **The preservation gate in `refine`** and honest content.
- **Retiring `udixio-ui-usage`**, keeping its rule that installed typings beat live docs.
- **The animation rule**: every engine and mechanism asked of the maintainer first.
