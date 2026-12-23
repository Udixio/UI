# Design agent, step 0: two brands built end to end

Date: 2026-12-02. Branch: `chore/design-agent-step0`. Plan: `docs/superpowers/plans/2026-12-01-design-agent-step0.md`.
Spec: `docs/superpowers/specs/2026-12-01-udixio-design-agent-design.md` (§8 step 0, §5.2). Everything cited is under
`experiments/design-agent-step0/`.

## 1. Protocol, in ten lines

1. A consumer React + Vite app built from packed tarballs of today's packages (`scripts/pack.mjs`, `template/`).
2. Two fictional brands: Brindille (gardening, near Material), Halde (bike-courier dispatch, far from Material), `briefs/`.
3. A Sonnet 5.5 subject wrote each theme and the v3 kit (root `DESIGN.md` + `design/voice.md`, `assets.md`, `surfaces/*`);
   others derived v2 (one short root) and v4 (one long file with resolved tokens); a parity review fixed differences.
4. v1 = theme only, no kit. 2 brands × 4 variants × 3 screens = 24 runs, each built by a fresh Sonnet subject with no
   browser, reading the docs on a local doc site; every run builds.
5. Deterministic checks (`scripts/check-run.mjs`), captures in light, dark, reduced motion, desktop and mobile
   (`scripts/capture.mjs`), gaps from the subjects' notes plus two analysts (`log/`).
6. A blind page (`review/index.html`, key in `review/key.json`): an Opus judge and the maintainer ranked "fits the
   brief" and "quality". The maintainer ranked Brindille and commented on everything; they did not rank Halde.

## 2. Results

### 2.1 Rankings (1 = best; letters decoded with the key)

| Screen | Judge fit | Judge quality | Maintainer fit | Maintainer quality |
|---|---|---|---|---|
| brindille/landing | v1 > v4 > v3 > v2 | v4 > v1 > v3 > v2 | **v1** = 1; v2, v3, v4 = 2 | same |
| brindille/today | v1 > v2 > v4 > v3 | v1 > v2 > v4 > v3 | **v1** 1, v4 2, v2 3, v3 4 | v4 1, v2 2, v1 3, v3 4 |
| brindille/add-plant | v1 > v2 > v3 > v4 | v1 > v3 > v4 > v2 | **v1** 1; v2, v3, v4 = 2 | v2, v3, v4 = 1; v1 2 |
| halde/landing | v1 > v3 > v2 > v4 | v1 > v2 > v3 > v4 | not ranked | not ranked |
| halde/dispatch | v1 > v2 > v4 > v3 | v1 > v2 > v4 > v3 | not ranked | not ranked |
| halde/new-delivery | v1 > v2 > v3 > v4 | v1 > v2 > v3 > v4 | not ranked | not ranked |

- **The theme-only variant (v1) fits the brief best**: first for the judge on 6 of 6 screens, first for the maintainer on
  3 of 3 Brindille screens. Judge mean fit rank: v1 1.0, v2 2.5, v3 3.17, v4 3.33.
- **The kits make screens converge.** The maintainer's comments on every Brindille screen: "A C et D se ressemblent
  trop", "quasiment identiques". The three kit variants applied the same rules and produced the same sparse layout; v1,
  with no rules, was the only one that looked different (but overloaded on mobile, buttons too large).
- **Quality is split**: the maintainer preferred kit variants on quality for today and add-plant, mostly for small
  details (checkbox on the right, no chip rows on mobile, title size).
- **The analysts disagree** (0 of 6 v1 runs tagged good; v3 5 of 6). They judged compliance with the kit, so a run
  without a kit could not pass: that measure is circular and is not used to choose the structure.
- **Halde failed as a brand.** Maintainer: the branding is "raté"; they understood a railway newspaper, not bike
  couriers; dispatch looks like "les vieilles interfaces de logiciel de caisse"; new-delivery has cards in cards and
  outlines everywhere; "on a voulu exclure Material 3 mais il n'a pas été remplacé"; "la définition du projet même a
  fortement impacté les résultats".
- **Landings are not landing pages**: one section each, "un début de maquette non fini".

### 2.2 The maintainer on the brand kit (verbatim points, Brindille and Halde)

1. Theme values look random: `tertiary: () => ({ hue: 45, chroma: 28 })` instead of deriving from the source colour
   with the `Color` API (`withHue`, `withChroma`…).
2. Responsive rules restate Tailwind's defaults: useless.
3. `design/surfaces/*` do not belong in `DESIGN.md`: per-screen documentation to maintain, and planning tools keep
   their own space. **"DESIGN.md doit seulement contenir le générique, pas le cas par cas."**
4. Assets need no markdown file; at most an `assets`/`public` folder.
5. Why a `voice.md` plus a voice intro in `DESIGN.md`?
6. Why do components not have their own design file?
7. The typefaces (Caveat; IBM Plex) are unusual and unjustified: was it a deliberate choice?

### 2.3 Deterministic checks and captures

All 24 runs: zero findings (no literal colour, arbitrary radius or shadow, raw transition, numeric motion timing,
foreign UI library); all captures pass (no blank page, no console error, light and dark differ). The agents respect the
token rules; what fails is design, which these checks do not see.

### 2.4 The gap backlog (`log/gaps-by-category.md`: 297 entries, 74 distinct)

Top ten for Track 1:
1. Docs: per component, every `className` part, which part draws the corner, its default classes (11 runs).
2. Docs: `llms.txt` links no theme page; no page lists the generated utilities and tokens (11 runs).
3. Docs: default colour roles per variant and the `tailwind-merge` rule on every component page (8 runs).
4. Docs: `typography.md` gives `text-headline-md`; the CSS has `text-headline-medium`; a wrong class is dropped
   silently (5 runs; it made Brindille v3/today's titles 12 px).
5. Engine: `Button` writes its radius inline, so `rounded-none` cannot square it; `shape="squared"` is still
   rounded (all 12 Halde runs).
6. Component: no single-choice group (radio or segmented) (9 runs).
7. Component: no Table (9 runs).
8. Engine: no shape, spacing or elevation tokens in the theme (5 runs).
9. Engine: font family not selectable per role; `Button size="large"` uses the headline role, so Brindille's
   handwriting appears on buttons (5 runs).
10. Engine: no action pairing for an inverse-surface band (3 runs).

Also: generic font fallbacks emitted quoted (inoperative); `theme.config.ts` cannot be loaded from outside the app;
the ESM build throws "Invalid color input" in a second realm.

### 2.5 DESIGN.md 0.4.0 (`log/kit-lint.md`)

The official lint rejects the seed front matter (`hue`/`chroma` are "not a valid color") and does not resolve
`@design/…` references; only v4 (resolved tokens) passes, with warnings.

## 3. What step 0 shows

1. **More rules, less design.** On this sample, every kit variant lowered fit and diversity compared with the theme
   alone. Written per-screen composition (surfaces) and long rule lists turned the agent into a form filler.
2. **A brand kit cannot rescue a bad brand definition.** Halde's brief dictated taste and the kit author added an
   obscure reference world ("a railway timetable on carbon paper"); the result was unreadable to the maintainer.
   Brand definition needs the human's validation before anything is built on it.
3. **The theme is under-used and under-justified.** Agents set palettes with arbitrary numbers instead of deriving them
   from the source colour, and chose typefaces without saying why.
4. **Agents without eyes ship sparse or broken layouts.** No subject saw its screen; landings stopped after one
   section; Halde's squared buttons stayed round in all 12 runs and no agent noticed.
5. **Machine checks are necessary but blind to design**: 0 findings everywhere.

## 4. Recommendation on the kit structure (spec §5.2) — for the maintainer to decide

Following the maintainer's comments and the rankings:
- **One short, generic `DESIGN.md`**: what the product is (one plain sentence first), the brand's temperament, the
  few rules that hold everywhere, and the reason for each theme choice (why this source colour, why these typefaces).
  No per-screen files, no `voice.md`, no `assets.md` (assets live in the project's asset folder), no responsive rules.
- **Values derived, not typed**: palettes built from the source colour through the `Color` API, so the config shows
  the relation, not numbers.
- **Component rules in the components themselves** (wrappers and their docs), not in the brand file.
- The open point is item 6 of §2.2: a design file per component, or the wrapper's own TSDoc as its design note.

## 5. Limits

- Small sample: 2 brands, 3 screens, 1 run per cell; one judge model; the maintainer ranked 3 screens.
- Letters were not balanced across positions (D was v4 on 4 of 6 screens).
- Subjects had no browser on purpose; screens are worse than an agent with visual feedback would make.
- Content was in English, which made the maintainer's reading harder.
- Protocol deviation: the first kit-author prompts were truncated (controller bug); both authors found the full prompt
  file, and Halde's author read other protocol files (logged as its first gap).
- The briefs were written by the experiment, not by a client: Halde's taste list shaped its failure.

## 6. Next

- Fix the top ten gaps (Track 1), starting with the docs ones and the `Button` inline radius.
- Re-run a smaller step with (a) the brand definition validated by a human first, (b) the generic `DESIGN.md` above,
  (c) a browser for the building agent, (d) landing briefs that ask for a full page, (e) French content.
