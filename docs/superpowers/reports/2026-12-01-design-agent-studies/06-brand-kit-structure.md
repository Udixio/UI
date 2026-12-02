# Study 06: What a brand kit contains and how it is split

Date: 2026-12-01. Scope: the brand-specific layer of spec §5 (`DESIGN.md` and its sub-files). Nothing in the repository was edited. Claims marked **[secondary]** were not confirmed on the primary page; **[Hyp]** needs a test.

## 1. Decision

Both rejected proposals failed on the same point: they chose *what to write* before asking *when it is read*.

- Proposal (a) split the kit by design discipline (colours, typography, shape, elevation, motion). Human brand books are split that way because a specialist looks one chapter up. An agent never has a "colour task": every screen touches all five at once, so the five generated files are either all loaded (no saving) or all skipped (no value), and they restate what the tokens already enforce.
- Proposal (b) kept one short file of "brand decisions". The size is right; the content is too thin. It drops what only the brand can say and a model cannot infer: voice, real assets, how each kind of screen is composed, and approved examples.

Recommendation: **one short root, always read for UI work; sub-files split by task, created only when earned; nothing generated except a small seed block.** The maintainer's instinct (a root that references sub-files) is right. The part I would drop is generating those sub-files from the theme.

## 2. The structure

| File | Holds | Written by | Read when | Size |
|---|---|---|---|---|
| `AGENTS.md` managed block | One line: "before creating or changing anything a user sees, read `DESIGN.md`, then only the files its index names" | `setup` (generated) | Every task | 1 line of brand |
| `DESIGN.md` | The brand core: reference world, audience, the rules that hold on every screen, voice in five lines, the index | Agent drafts from intake, **human approves** | Every UI task | 60 to 100 lines, cap 120 (about 1,200 tokens) |
| `DESIGN.md` front matter | `name`, `description`, and the theme's *inputs* only (seed colours, the two families) | Theme plugin (generated) | Tools, not the agent | About 12 lines |
| `design/voice.md` | Word list, message patterns (empty, error, success, onboarding), numbers and dates, do/don't pairs with real sentences | Agent drafts, human approves | Writing more than a label | 40 to 120 lines |
| `design/assets.md` | Logo files and rules, photography and illustration policy, icon set, with paths; what does **not** exist | Human supplies, agent records | A screen needs a logo, picture or illustration | 20 to 60 lines |
| `design/surfaces/<surface>.md` | One per kind of screen the product really has (landing, onboarding, app screen, form, email): its job, composition, density, where the signature goes, the reference implementation, corrections from review | Agent, **after** the first build of that surface is approved | Building or changing that surface | 30 to 60 lines each |
| `design/reference/*.png` | Screenshots of approved screens, light and dark | Capture script | The critic; humans | Images |
| `theme.config.ts` | Every value | Human or agent | When a value changes | Unchanged |

Rules that make it work:

1. **Day one is `DESIGN.md` alone.** A sub-file is created when a section passes about 15 lines, or when a surface is first built. Never all at once.
2. **References are one level deep**: sub-files are named in the root's index, never by each other.
3. **A rule is observable or it is cut.** "Friendly" is not a rule. "One action per screen; the second is a text link" is.
4. **Only confirmed decisions are written.** Inferred ones are marked. No summary of the repository, no restated token values, no generic UX advice.
5. `design check` enforces the size caps, the broken references and the font and colour names used in the prose.

Typical load: a back-end task reads one line. A UI task reads the root (about 1,200 tokens). An onboarding screen adds one surface file and perhaps `voice.md` (about 3,000 tokens in total). For comparison, the community `DESIGN.md` files weigh 7,000 tokens each, read whole.

## 3. Example: Brindille (a gardening app for beginners)

`DESIGN.md`:

```markdown
---
name: Brindille
description: A gardening companion for people who have never kept a plant alive.
colors:            # generated from theme.config.ts: inputs only
  primary: "#4F7A3A"
  tertiary: "#C8763A"
typography:
  display: { fontFamily: Fraunces }
  body: { fontFamily: Figtree }
omitted:
  - { section: spacing, reason: "Values live in theme.config.ts" }
---

## Overview
A seed packet from a small family nursery: one drawing, the plant's name set
large, three facts on the back. For adults with a first balcony or windowsill
who expect to fail. The app's job is one small task today, then leave.
Not this: a dashboard of charts, a botany encyclopedia, a game with streaks.

When rules compete: 1. the user knows what to do today; 2. nobody is made to
feel guilty; 3. the plant is the hero; 4. everything else.

## Colors
- Terracotta (tertiary) means "this plant needs you". Nothing else uses it:
  no buttons, no badges, no decoration.
- Error red is for the app's failures (no network), never for the user's
  (a missed watering is terracotta).

## Typography
- Fraunces only for plant names and screen titles, never below title size.
- Latin names: body italic, after the common name, never alone.

## Layout
- One task per screen, one filled button. A second action is a text link.
- Single column up to 640px wide even on desktop; side space stays empty.
- The plant picture comes first and takes at least a third of the first screen.

## Shapes
- Photos and drawings sit in the largest radius; controls keep the default.

## Motion
- Things grow in (scale from the bottom edge), nothing slides or bounces.

## Voice & Content Strategy
A neighbour over the fence: plain, warm, specific. Sentence case. "You", never
"users". Say what to do and how much: "Give it half a glass", not "Water
moderately". Failure is normal and said so: "Basil often droops in winter."
No exclamation marks, no puns on plant names. More: `@design/voice.md`.

## Do's and Don'ts
- Do show the next task before any statistic.
- Don't use streaks, scores, badges or progress rings.
- Don't use stock photos of perfect gardens; see `@design/assets.md`.
- Don't show more than three facts about a plant at once.

## Index
- Writing messages, empty or error states: `@design/voice.md`
- Logo, plant drawings, photos, icons: `@design/assets.md`
- First-run and adding a plant: `@design/surfaces/onboarding.md`
- Today, plant sheet, lists: `@design/surfaces/app-screen.md`
- Reference screen for app screens: `src/routes/today`
```

`design/surfaces/onboarding.md` (excerpt):

```markdown
# Onboarding and adding a plant
Job: one plant added and its first task scheduled in under a minute.
- Three steps at most, one question each, the answer is a picture to tap.
- No account before the first plant exists.
- "I don't know" is always an answer and never a dead end.
- The last step shows the first task with its date, not a congratulation.
Reference: `src/routes/welcome` · `design/reference/onboarding-light.png`
From review: step 2 once asked for light in lux. Ask "Where does it live?"
with four window drawings.
```

`design/voice.md` (excerpt):

```markdown
| Situation | Write | Not |
|---|---|---|
| Missed watering | "Your fern is thirsty. Half a glass today." | "You missed 3 waterings!" |
| Empty list | "No plants yet. Start with the one nearest to you." | "Nothing here." |
| Plant died | "It happens to every gardener. Want to try an easier one?" | "Plant removed." |
Words: "plant" not "specimen"; "repot" not "transplant"; days as "in 3 days".
```

## 4. Why each part exists

| Part | Without it | Evidence |
|---|---|---|
| **Short root, hard cap** | Rules compete with each other and with the task; adherence falls | Claude Code docs: "target under 200 lines... Longer files consume more context and reduce adherence". Chroma (18 models): performance "consistently degrades with increasing input length", and one topically related distractor already hurts. IFScale: instruction-following decays as instruction count grows. Anthropic's frontend prompt changes output at about 400 tokens. |
| **A reference world, not adjectives** | The model lands in the middle of "modern, clean, friendly": generic output | DESIGN.md `PHILOSOPHY.md`: "Adjectives describe a region. A specific reference describes a point." Vercel: "keep the layout clean" was read differently by every model. |
| **"Not this" and named don'ts** | Defaults return (hero, three cards, streaks) | Vercel: naming recurring generated patterns lets agents avoid them "far more reliably". NN/g recommends "anti-tone words". The DESIGN.md philosophy warns that a long don't list signals a vague reference, so the list stays short. |
| **Usage rules under Colors, Typography, Layout** | Tokens apply the right values to the wrong meaning (terracotta on a button) | The DESIGN.md philosophy's own example: the accent "appears only inside diagrams". This is the part of colour a token cannot carry. |
| **Priority order** | The agent settles conflicts arbitrarily | Claude Code docs: with contradicting instructions "Claude may pick one arbitrarily". Vercel's file has a "Use this priority order" section. |
| **Voice** | Copy is generic, cheerful, inconsistent | Every content guide surveyed has it (Mailchimp, Atlassian, Carbon). DESIGN.md added a Voice section in November 2026. NN/g reports that tone changes perceived friendliness and trust **[secondary]**. |
| **Assets with paths, and what is missing** | Invented logos and stock imagery, or empty frames | Hallmark asks for material first and "never invent[s] a number, a quote or a logo"; Impeccable's `PRODUCT.md` has "Evidence on Hand... State absences". Brand books always carry logo and imagery chapters (NN/g, Uber, IBM). |
| **Surface files** | Every brand gets the same layout in other colours (S5 §2.1) | Vercel: the file "changed the page's structure and hierarchy... not just the styling", and its guidance is organised per artifact; its in-repo skill routes to `surfaces-{surface}.md`. |
| **Reference implementation and screenshots** | The model rebuilds the style "from just words alone" | Vercel's explanation of why the prose port failed: in the repo the agent is "surrounded by real components and shipped examples". Anthropic: prefer "diverse, canonical examples" to "a laundry list of edge cases". UICrit few-shot gain (S2). |
| **Split by task, on demand** | Either everything is loaded or nothing is | Claude Code: imports "don't reduce... context cost"; path rules and nested files load on demand. Skills: references "one level deep". Hallmark: "loading more is the largest avoidable cost". Impeccable reads long files "as a map". |
| **Human approval** | Machine-written context that repeats what exists | ETH Zurich (AGENTS.md study): LLM-generated context files lowered success (Sonnet 4.5: 73.2 to 65.2 %) and raised cost by over 20 %; developer-written ones were neutral to slightly positive. Their advice: include only what is not already documented. Vercel: people approve what becomes a standard; one screenshot or one comment never does. |

## 5. What I leave out, and why

- **`design/colors.md`, `typography.md`, `shape.md`, `elevation.md`, `motion.md` generated from the theme.** The values are applied by the tokens; how to use tokens is in Udixio's docs; `theme.config.ts` is already the shortest statement of the brand's choices (15 lines in `apps/doc`). A generated rendering is the redundant, machine-written context the ETH study found harmful and costly. Vercel made the same call: mechanics went into a stylesheet the agent "never actually reads".
- **A full resolved token block in the committed file.** In Google's own example it is half the file (4.1 KB of 8.4 KB). Offer it as an export for other tools, not as reading for the agent.
- **`components/<name>.md`.** A project component is documented at its source, with its one-line entry in the `AGENTS.md` index (spec §5.3). Brand-level component rules ("one filled button") are in the root.
- **`patterns/*.md` and `composition.md`.** Generic pattern guidance is Udixio documentation (§4.6). The brand's bend is the surface file; the global temperament is three lines under Layout.
- **Mission, vision, values, positioning statements.** Brand books open with them, for people. One sentence of audience and job is what changes a screen.
- **Logo construction, print, co-branding rules.** Out of scope for UI; the path and the two usage rules go in `assets.md`.
- **A decision log.** Git has it. Accepted contrast exceptions are one line under Colors.
- **Catalogue sections of the community files** (colour tables, type hierarchy tables, breakpoints, per-component styling). On Udixio these are the theme.

## 6. Mapping

**To the DESIGN.md standard** (spec on `main`, fetched today):
- The root is a valid `DESIGN.md`: canonical `##` headings in the canonical order (Overview, Colors, Typography, Layout, Elevation & Depth, Shapes, Motion, Voice & Content Strategy, Components, Do's and Don'ts). All are optional; `omitted:` records why one is absent. Unknown sections (`Index`) are "preserved".
- The standard is single-file, but `main` defines **external references**: a code span `@path/file.md#fragment`, resolved from the `DESIGN.md` directory, which a consumer must "resolve... on demand", and which `broken-ref` validates. That is exactly the root-plus-sub-files model. It is not in release 0.4.0 **[Hyp]**: under 0.4.0 the references are plain code spans, to verify with the lint.
- The standard's own philosophy supports the content choice: "The prose is the most vital part", tokens "serve as context and are not rendering instructions".
- Seed-only front matter is mode-agnostic, so the 0.4.0 light/dark problem (S5 §2.7) does not arise in the committed file. Whether the lint warns on so few tokens is **[Hyp]**.

**To the theme: what a plugin can usefully generate**
1. The **seed front matter** (name, seed colours, two families), kept in sync with `theme.config.ts`, prose untouched.
2. A **full export on request** (`design export`): complete resolved `DESIGN.md` for Stitch or another tool, grouped light and dark when the installed CLI accepts it. Not committed.
3. `fromDesignMd()` for intake of a foreign file.
4. **Checks**, the most valuable output: prose that names a font, colour role or token the theme does not have; size caps; broken references; contrast exceptions present in the theme but not recorded.
5. Optionally, the list of **names this project adds** to the defaults (custom palettes, sub-themes), in the `AGENTS.md` block, since the generic docs cannot know them.

Not from the theme plugin: screenshots (they need a browser; that is the CLI's capture script) and any prose.

**Changes this implies to spec §5** (for the maintainer to decide): §5.1 loses the five generated files, `composition.md`, `patterns/` and `components/`, and gains `assets.md`, `surfaces/` and `reference/`; §5.2's plugin writes a block and checks, not files.

## 7. What real guidelines and files look like (basis)

- **Design systems split by discipline for lookup, with a small always-true core.** Carbon: Foundations (grid, colour, content, icons, motion, spacing, themes, typography), Components, Patterns, Data visualization. GOV.UK: Styles, Components, Patterns. Material 3: Foundations, Styles, Components. NN/g: a design system is a style guide (brand, content or front-end) plus a component library plus a pattern library. Atlassian: Foundations, Components, and voice as three traits ("Bold", "Optimistic", "Practical, with a wink") each with when to dial it up or down and "Places to use".
- **The brand layer is separate from the system.** IBM keeps the Design Language (philosophy, typography, colour, iconography, illustration, photography, layout, animation **[secondary]**) apart from Carbon. Uber's brand site lists nine elements: logo, colour, composition, iconography, illustration, motion, photography, tone of voice, typography **[secondary]**. Mailchimp's content guide has 17 sections and a TL;DR page; its rule: "You have the same voice all the time, but your tone changes." Polaris's site has moved; its structure was not verified.
- **DESIGN.md in practice.** Google's three examples: 8.4 to 9.0 KB, half of it tokens, about 64 lines of prose. VoltAgent's 84 brand files: median 28.5 KB (4 to 44 KB); the four I opened run 247 to 737 lines, with the standard sections plus Responsive and an iteration guide, mostly value catalogues. Vercel's official `design.md`: 65 KB, 513 lines, one file, organised by workflow (frame the audience's job, choose the composition, apply the canvas per artifact, "Reject generated-design reflexes"), loaded per design request, written through "well over 200 runs" of evals.
- **Two-file precedent.** Impeccable separates `PRODUCT.md` (users, purpose, positioning, brand commitments, evidence on hand) from `DESIGN.md` (the visual system) and forbids visual choices in the first. I keep one root because Udixio's visual system already has a home in the theme; the product facts that matter fit in the Overview.

## 8. Confidence and what is unproven

- **High**: keep values out of the kit; no generated per-discipline files; a short root; observable rules; real assets recorded. Several independent sources agree, and the redundancy cost is measured.
- **Medium**: splitting by surface and task. It follows from how every on-demand mechanism works and from Vercel's practice, but nobody has published a comparison of one file against root plus sub-files for design output.
- **Low**: the exact numbers (100 lines, 15-line threshold, 60 lines per surface). They are set from neighbouring guidance (200-line and 500-line limits, Google's 64-line examples), not measured.
- **Unproven**:
  - That any `DESIGN.md` improves brand fit. The only measurement found is Vercel's: 39 known failures against 91, on six pages, by one model, counting only failures already written down; "every one of them... still had at least one failure serious enough to block shipping".
  - That reference screenshots or a reference route help brand fit specifically. The evidence is by analogy (few-shot critique, shipped exemplars).
  - That agents open the sub-file the index names. Vercel found skills were not invoked in 56 % of cases; an explicit instruction did better (79 %). The trigger rate must be measured per harness.
  - The ETH result is on bug-fixing tasks, not design. I use it for the cost of redundant context, not as proof about brand files.
  - Vercel's file is long (about 16,000 tokens) and works for them. It is loaded only for design requests and was tuned over 200 runs, which a project kit will not be; a longer single file is a legitimate alternative to test.
- **Test in step 0**, same brand and same three screens, brand-fit matching as the measure: (1) theme only; (2) root only; (3) root plus surface file and voice; (4) one long file in the community style. If (3) does not beat (2), ship the root alone and drop the sub-files.

## Sources

Fetched 2026-12-01 unless marked. DESIGN.md spec, `PHILOSOPHY.md`, examples: github.com/google-labs-code/design.md (main). Community files: github.com/VoltAgent/awesome-design-md (tree sizes via the GitHub API). Vercel: vercel.com/design.md; vercel.com/blog/how-our-agents-build-on-brand-pages-with-design-md (2026-08-31); vercel.com/blog/teaching-agents-product-design-at-vercel. Hallmark: github.com/Nutlope/hallmark `skills/hallmark/SKILL.md`. Impeccable: github.com/pbakaus/impeccable `SKILL.md`, init and document references. ETH Zurich: arxiv.org/abs/2602.11988. Chroma, Context Rot (2025-07-14): trychroma.com/research/context-rot. IFScale: arxiv.org/abs/2507.11538. Anthropic: anthropic.com/engineering/effective-context-engineering-for-ai-agents; claude.com/blog/improving-frontend-design-through-skills; code.claude.com/docs/en/memory; platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices. Rule types and the 500-line advice: cursor.com/docs/context/rules, which now redirects to docs.grok.com/build/agents-window/rules. Design systems: carbondesignsystem.com; design-system.service.gov.uk/styles; atlassian.design/foundations/content/voice-tone; styleguide.mailchimp.com; nngroup.com/articles/design-systems-101, /design-systems-vs-style-guides, /tone-of-voice-dimensions. Earlier studies S1, S2 and S5 in the spec's report folder.
