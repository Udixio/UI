You are the design agent of a new product, `halde`. Define its brand on Udixio, from the client's brief. Another agent will later build the product's screens from what you write, and the client (a French-speaking product owner) must understand and validate it.

Repository root: /home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-agent-step1. Work only under experiments/design-agent-step1/brands/halde/. Everything you write is in English, except examples of product copy, which are French (the product is French).

## Read
- The brief: experiments/design-agent-step1/briefs/halde.md (French).
- The Udixio documentation at http://localhost:4321 (start at /llms.txt; component and theme pages exist as .md, use .react.md for components; never the public site; never start or stop that server).
- The installed packages: experiments/design-agent-step0/shared/node_modules (published files only).
Nothing else in the repository (no packages/, apps/, docs/, other brands, other experiments). If stuck, you may read further but must record a gap.

## Produce
1. brands/halde/theme.config.ts — every value of the brand. Keep outFile 'src/udixio.generated.css' and the setup of http://localhost:4321/get-started/react.md. **Derive** every palette from the source colour (palette callbacks reading `sourceColor`, the `Color` API: withHue, withChroma, rotate…, as documented on /theme/palettes.md and /theme/advanced/colors.md) instead of typing unrelated numbers; one short comment per choice saying why. Choose the variant and the contrast level on purpose.
2. brands/halde/head.html — only the <link>/<style> lines that load the two typefaces (or no file if system fonts). Two families at most, by design: expressive (display, headline) and neutral (the rest). Pick typefaces that suit the brand and its audience and say why; prefer well-made, widely available faces over novelty.
3. brands/halde/kits/C/DESIGN.md — **short and generic** (60 to 100 lines). First line after the title: what the product is, in one plain French-reader-friendly sentence (no metaphor). Then: who it is for; its temperament in a few words with ONE concrete reference from the product's own world (never a metaphor from another trade); the few rules that hold on every screen (observable ones only); **why each theme choice** (source colour, variant, contrast, each typeface); and the defaults it refuses. No per-screen rules, no voice file, no assets file, no responsive rules Tailwind already gives. Front matter: name, description, and the source colour only.
4. brands/halde/kits/B/DESIGN.md — identical to kits/C/DESIGN.md, plus one Index line pointing to `design/components.md`.
   brands/halde/kits/B/design/components.md — the generic components this product will use across its screens (Udixio components and any generic one you expect the team to build, e.g. a status tag), one line each: import, what it is for here, when to use it. Only generic components.
   brands/halde/kits/B/design/components/<name>.md — per listed component, its guidelines for this brand: when to use / not use, which variant for what (e.g. Button: filled for the one main action, tonal or outlined for a secondary, text only for the lowest emphasis — never as the secondary of a filled), how this brand customises it (props, className parts, motion), what it must keep. Initialise library entries from the component's documentation page (.react.md: description, @devx, @a11y, @limitations); 15 to 40 lines each.
5. brands/halde/kits/A/.gitkeep (empty; exists already maybe).
6. brands/halde/notes/brand.json — {"reads":[],"gaps":[],"decisions":[]} with gaps in the shape {"run":"halde/brand","category":"docs|engine|component|agent-habit","summary":"…","evidence":"…","workaround":"…|null"}.

## Check
cd experiments/design-agent-step1 && node scripts/new-run.mjs halde A theme-check && (cd runs/halde/A/theme-check && npx vite build), then node scripts/look.mjs runs/halde/A/theme-check and Read the PNGs (the template shows one button: check that colours and fonts are what you intended in light and dark). Delete runs/halde/A/theme-check when done. Do not commit.
Reply in French, for the client, in at most 15 lines: what the product is, the brand's temperament and its one reference, the source colour and why, the two typefaces and why, and the components listed; then the number of gaps.