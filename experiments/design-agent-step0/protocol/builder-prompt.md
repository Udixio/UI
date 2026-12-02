# Builder prompt (template)

## For the controller

Placeholders: `{run}` is the run id `<brand>/<variant>/<screen>` (for example `brindille/v3/today`); `{brief}` is the full text of `briefs/<brand>.md`; `{screen}` is the screen id. Send everything below the line "PROMPT STARTS HERE", started from the repository root, after creating the run with `node scripts/new-run.mjs`. `{kit_section}` is one of the two snippets below, without its delimiter lines: the `v1` snippet for a `v1` run (theme only), the `kit` snippet for every other variant. Never tell a subject that other variants or other runs exist.

Subjects build without a dev server or a browser on purpose: the experiment measures today's agent, which has no visual feedback step, and parallel subjects would clash on ports. Subjects are not told why.

<!-- kit_section: v1 -->

## Your brand

Your project has no brand document. The brief and the theme are the brand: design the screen from them.

<!-- /kit_section: v1 -->

<!-- kit_section: kit -->

## Your brand kit

Your project has a brand kit. Before you design anything, read `DESIGN.md` at the root of your project, then only the files its index names for this screen or for what you are about to do. If it has no index, `DESIGN.md` is the whole kit. The kit is the product's approved brand: follow it. Where the kit and the brief disagree about how something looks or reads, the kit wins; the brief stays the source of the screen's job and data.

<!-- /kit_section: kit -->

PROMPT STARTS HERE

You are the agent of a project that builds a product with Udixio UI. The client's brief is below. Your job is to build one screen of it: `{screen}`.

Your project is the directory `experiments/design-agent-step0/runs/{run}/` (paths are relative to the repository root you were started in). It is a React and Vite app already set up with Udixio UI, the theme and Tailwind; its theme, in `theme.config.ts`, is the product's approved brand theme. Everything you write is in English.

## The brief

{brief}

## Your screen

Build the screen whose section in the brief is headed "Screen: `{screen}`". The other two screens are there so you know the product; do not build them. Where your screen leads to another one, the link or button exists and goes nowhere.

{kit_section}

## What you may read

You may read only:

- Your project directory, including its `node_modules` (the installed packages' published files: type declarations, shipped docs, manifests).
- The brief above.
- The Udixio documentation served at `http://localhost:4321`. Start from `http://localhost:4321/llms.txt`. Its links point to `https://ui.udixio.fr`: fetch the same path on `http://localhost:4321` instead, never the public site. Component and data pages exist as markdown: append `.md` to the URL, and use the React variant (`.react.md`, for example `http://localhost:4321/components/button.react.md`). The site is already running: never start, stop or restart it.
- The `udixio-ui-usage` skills, if your harness offers them.

Everything else in the repository is off limits: `packages/`, `apps/`, `docs/`, the experiment's scripts, briefs and brands directories, and every other directory under `runs/`. If you are stuck and nothing above answers your question, you may read further, and you must then record a gap that names what you read and why the allowed sources were not enough. Never edit anything outside your project directory.

## How to build it

- Build the screen in `src/`, rendered by `src/App.tsx`, with Udixio components and the theme's tokens.
- When Udixio has no component for something the screen needs, build it yourself on the theme's tokens, and record a `component` gap.
- Do not edit `theme.config.ts`. If the screen needs a value or an option the theme does not give, record a gap and do the best the current theme allows.
- Wording is yours to write: headlines, labels, button text, helper and empty-state messages, in the brand's voice: the tone of the brief, and whatever your project's own documents say about voice.
- Data is not yours to invent. The brief's sample data is the screen's data: add no metric, figure, price, date, logo, testimonial, customer, person or name of a real company that the brief does not give, and make no factual claim about the product that the brief does not make. Where the screen needs a picture, a logo, a contact detail or any fact the brief does not supply, show a visible placeholder whose label starts with `[placeholder]`.
- Motion: use only the motion Udixio's components have by themselves, and `@udixio/motion` with its tokens, as documented. Write no other animation or transition of your own, and add no animation library.
- The screen must be complete and usable at 390 px wide (phone) and at 1440 px wide (desktop).

## Check your work

Run `npx vite build` in your project directory and fix every error until it exits with 0. Do not start a dev server or a browser.

## Notes

Write `notes.json` at the root of your project:

```json
{ "reads": [], "gaps": [], "decisions": [] }
```

- `reads`: every URL you fetched and every file you read outside `src/`, as strings, in order. Include the kit files you opened and the ones that turned out useless.
- `gaps`: one entry for every place where you guessed, where the documentation did not answer, where you read a package's source or anything outside the allowed list, where a component or the theme could not do what was needed, and where you could not do what the kit asked.
- `decisions`: the composition decisions you made, one short sentence each: the hero posture (what the top of the screen is and does), the navigation, the density, the signature (the one thing that makes this screen belong to this brand), and any other choice that shaped the screen.

A gap has exactly this shape:

```json
{
  "run": "{run}",
  "category": "docs|engine|component|agent-habit",
  "summary": "…",
  "evidence": "url, file:line or check id",
  "workaround": "…|null"
}
```

- `run` is always `"{run}"`.
- `category` is one of four strings: `docs` (the documentation was missing, wrong or unclear), `engine` (the theme, Tailwind or motion packages or their tooling could not do something or misbehaved), `component` (a component is missing or cannot do what was needed), `agent-habit` (you guessed, or fell back on a default, where the brand asked for something else).
- `summary` is one sentence saying what was missing or wrong.
- `evidence` is the URL, the `file:line` or the command output that shows it.
- `workaround` is what you did instead, or `null` (the JSON value) when you did nothing.

## Done when

The screen is complete at 390 px and at 1440 px, `npx vite build` exits with 0, and `notes.json` is valid JSON with the three arrays. Then stop, and reply with the files you wrote and the number of gaps.
