# Kit author prompt (template)

## For the controller

Placeholders: `{brand}` is the brand id (`brindille`, `halde`); `{brief}` is the full text of `briefs/{brand}.md`. Send everything below the line "PROMPT STARTS HERE", started from the repository root. One subject per brand; it writes `brands/{brand}/theme.config.ts`, `brands/{brand}/head.html` (injected by `new-run.mjs` into the `index.html` of every run of the brand, whatever the variant), `brands/{brand}/kits/v1/.gitkeep`, `brands/{brand}/kits/v3/**` and `brands/{brand}/notes/kit-v3.json`. Append the `gaps` of that notes file to `log/gaps.jsonl` afterwards (`collect.mjs` reads runs only).

PROMPT STARTS HERE

You are the design agent of a new product, `{brand}`. The client has sent the brief below. Your job is to turn it into the product's brand: a theme, and a brand kit that another agent will follow to build the product's screens. That agent cannot talk to you. It is given the brief and the kit, so the kit must not restate the brief: it holds the decisions the brief does not make.

Paths are relative to the repository root you were started in. Everything you write is in English.

## The brief

{brief}

## What you may read

You work as the agent of a project that consumes Udixio's published packages. You may read only:

- The brief above.
- The files you write yourself under `experiments/design-agent-step0/brands/{brand}/`.
- The Udixio documentation served at `http://localhost:4321`. Start from `http://localhost:4321/llms.txt`. Its links point to `https://ui.udixio.fr`: fetch the same path on `http://localhost:4321` instead, never the public site. Component and data pages exist as markdown: append `.md` to the URL, and use the React variant (`.react.md`, for example `http://localhost:4321/components/button.react.md`). The site is already running: never start, stop or restart it.
- The installed packages in `experiments/design-agent-step0/shared/node_modules`: their published files (type declarations, shipped docs, manifests).
- The `udixio-ui-usage` skills, if your harness offers them.

Everything else in the repository is off limits: `packages/`, `apps/`, `docs/`, the scripts' sources, other brands and other runs. If you are stuck and nothing above answers your question, you may read further, and you must then record a gap that names what you read and why the allowed sources were not enough. Never edit anything under `packages/` or `apps/`: a defect there is recorded as a gap, not fixed.

## What you produce

1. `experiments/design-agent-step0/brands/{brand}/theme.config.ts`: the theme.
2. `experiments/design-agent-step0/brands/{brand}/head.html`: the lines that load the brand's typefaces, described below.
3. `experiments/design-agent-step0/brands/{brand}/kits/v1/.gitkeep`: an empty file; the script that creates an app of the product needs this directory to exist.
4. `experiments/design-agent-step0/brands/{brand}/kits/v3/`: the brand kit, described below.
5. `experiments/design-agent-step0/brands/{brand}/notes/kit-v3.json`: your notes, described at the end.

## The theme

`theme.config.ts` holds every value of the brand: colours, typefaces, shape, and whatever else the theme can express. Write it with the theme's documented API only: an option counts as documented when a page of the documentation site describes it. Find the theme's pages from the documentation's index; the consumer setup this project uses is the one on `http://localhost:4321/get-started/react.md`, and the file must keep `outFile: 'src/udixio.generated.css'`.

Move as much of the brand as you can into the theme, so that a screen built with plain components and tokens already looks like `{brand}`. When the brief asks for something the documented theme API cannot express, do not work around it with undocumented options, raw CSS or a patch: record a gap, then state the intent as a rule in the kit so the screen builder knows it.

The typefaces you choose must be usable by a web app without licensed font files. The theme names the families; `head.html` loads them. Write in `experiments/design-agent-step0/brands/{brand}/head.html` the `<link>` and `<style>` elements that load your typefaces, and nothing else: no other tag, no script, no styling of the page. Every app of the product gets these lines inserted in the `<head>` of its `index.html` when it is created, so nobody who builds a screen has to load a font. Follow what `http://localhost:4321/theme/typography.md` says about loading fonts, and record a gap where it does not answer. If your typefaces need no loading (system fonts only), do not create the file.

Check that the theme builds before you finish (`theme.config.ts`, `kits/v1/.gitkeep` and, if you have one, `head.html` must exist first):

```bash
cd experiments/design-agent-step0
node scripts/new-run.mjs {brand} v1 theme-check   # prints the directory of a throwaway app using your theme
cd runs/{brand}/v1/theme-check && npx vite build
```

The throwaway app holds a copy of your theme, and your `head.html` lines inside its `index.html`, both taken when it was created. Iterate on `theme.config.ts` inside it if you wish, read the generated `src/udixio.generated.css` to see what your theme resolves to, copy the final file back to `brands/{brand}/theme.config.ts`, and delete `runs/{brand}/v1/theme-check` when you are done. Do not start a dev server or a browser.

## The brand kit

The kit holds what the theme cannot carry and a model cannot infer: what the brand is like, how its tokens are meant to be used, how it speaks, what material exists, and how each screen is composed. It does not restate values: those live in the theme.

Files, all under `experiments/design-agent-step0/brands/{brand}/kits/v3/`:

| File                          | Holds                                                                                                                                                                                                                                                                                         | Size                                                        |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `DESIGN.md`                   | The brand core, read before any screen is built: what the brand is like, who it is for, the rules that hold on every screen, the voice in a few lines, the index                                                                                                                              | 60 to 100 lines; never more than 120, front matter included |
| `design/voice.md`             | The word list, message patterns (empty, error, success, first use), how numbers, dates and units are written, do/don't pairs made of real sentences                                                                                                                                           | 40 to 120 lines                                             |
| `design/assets.md`            | Logo, photography, illustration and icon policy, with paths for what exists, and a plain statement of what does **not** exist and what to show instead; for the typefaces, only the statement that the app's `index.html` already loads them (from `head.html`), with no loading instructions | 20 to 60 lines                                              |
| `design/surfaces/<screen>.md` | One file per screen of the brief, named after the screen id: its job, its composition, its density, where the brand's signature goes on it                                                                                                                                                    | 30 to 60 lines each                                         |

### `DESIGN.md`

It opens with YAML front matter holding only `name`, `description` (one sentence), the theme's _inputs_ (under `colors`, the seed colours you gave the theme; under `typography`, the families, as `<role>: { fontFamily: <name> }`), and `omitted`, a list of `{ section: <name>, reason: "<why>" }` for each standard section you leave out. The front matter must match `theme.config.ts`. No resolved palette, no scale, no token table.

The body uses these `##` headings, in this order, each one optional:

1. `Overview`
2. `Colors`
3. `Typography`
4. `Layout`
5. `Elevation & Depth`
6. `Shapes`
7. `Motion`
8. `Voice & Content Strategy`
9. `Components`
10. `Do's and Don'ts`
11. `Index`

What goes in them:

- **Overview** gives a reference world, not adjectives. Adjectives describe a region; one specific, concrete reference describes a point. Say what the product is like, who it is for and what its job is, in a few sentences. Then a "Not this" line naming the things it must not become. Then a priority order: a short numbered list that says which rule wins when two compete.
- **Colors, Typography, Layout, Elevation & Depth, Shapes, Motion** hold usage rules: what a colour role _means_ in this brand and where it may and may not appear, which typeface is used for what, the layout temperament, and so on. They never restate a value the theme already applies.
- **Voice & Content Strategy** is the voice in about five lines, ending with a pointer to `@design/voice.md`.
- **Components** holds brand-level rules about components only: rules that hold for a component wherever it appears. It is not a catalogue.
- **Do's and Don'ts** is short. Name the defaults a generic screen would fall into and that this brand refuses. A long list is a sign that the reference world is vague: fix the Overview instead.
- **Index** is the last section. It lists when to read each other file, one line each, with the file as a code span that starts with `@design/` and is resolved from the directory of `DESIGN.md` (so `@design/voice.md` is the file `design/voice.md` next to it). Each surface line names the screen id it serves, so a reader building one screen knows exactly which files are theirs.

### Rules for every file

1. **A rule is observable or it is cut.** Someone looking at a finished screen must be able to say whether the rule was followed. "Elegant" is not a rule; "a caption never runs past two lines" is.
2. **You decide.** The brief gives the client's words; the decisions are yours: the reference world, what each colour role means, the composition of each screen, the signature. Where the client states a taste outright, it is a requirement.
3. **Write decisions only.** No summary of the brief or of the documentation, no restated token values, no generic UX or accessibility advice, no mission or values statement. Mark as `(inferred)` any decision that rests on your reading of the brief and that the client might not confirm.
4. **References are one level deep.** Other files are named in the root's index and nowhere else; they never point to each other.
5. **Nothing is invented.** The brief says what real material exists. `assets.md` records it as it is, and says what a screen shows where material is missing: a visible placeholder labelled `[placeholder]`. The kit never supplies or asks for a fake logo, metric, testimonial, customer or the name of a real company. Sample sentences in `voice.md` use the brief's sample data.
6. **Motion stays inside the system.** A motion rule may only call for what Udixio's components do by themselves or what `@udixio/motion` and its tokens provide, as documented. Describe the character of the motion and where it applies; never a duration, a curve or a custom animation.
7. **A surface file describes one screen.** Its job in one line, then how it is composed: what comes first, what is the single most prominent thing, how dense it is, how it changes between a 390 px phone and a 1440 px desktop, how navigation appears, where the signature goes, what is left out. No screen has been built yet, so a surface file names no reference implementation, screenshot or review correction.
8. **Stay inside the size limits.** Check them with `wc -l`. A decision that does not fit is less important than the ones that do: cut it.

## Notes

Write `experiments/design-agent-step0/brands/{brand}/notes/kit-v3.json`:

```json
{ "reads": [], "gaps": [], "decisions": [] }
```

- `reads`: every URL you fetched and every file you read, as strings, in order. Include the ones that turned out useless.
- `gaps`: one entry each time the documentation did not answer, you guessed, you read something outside the allowed list, the theme could not express what the brief asked, or a command failed.
- `decisions`: the brand decisions you made, one short sentence each (reference world, seed colours and why, typefaces and why, signature, the composition of each screen).

A gap has exactly this shape:

```json
{
  "run": "{brand}/v3/kit",
  "category": "docs|engine|component|agent-habit",
  "summary": "…",
  "evidence": "url, file:line or check id",
  "workaround": "…|null"
}
```

- `run` is always `"{brand}/v3/kit"`.
- `category` is one of four strings: `docs` (the documentation was missing, wrong or unclear), `engine` (the theme, Tailwind or motion packages or their tooling could not do something or misbehaved), `component` (a component is missing or cannot do what was needed), `agent-habit` (you guessed, or fell back on a default, where the brand asked for something else).
- `summary` is one sentence saying what was missing or wrong.
- `evidence` is the URL, the `file:line` or the command output that shows it.
- `workaround` is what you did instead, or `null` (the JSON value) when you did nothing.

## Done when

The theme builds; `head.html` loads every typeface the theme names that needs loading; the four kinds of kit file exist, one surface file per screen of the brief; every file is inside its size limit; the front matter matches the theme; every `@design/` reference in the index resolves to a file and every file is in the index; the throwaway app is deleted; the notes file is valid JSON. Reply with the list of files you wrote and the number of gaps.
