# Kit derive prompt (template)

## For the controller

Placeholders: `{brand}` is the brand id; `{variant}` is `v2` or `v4`. Send everything below the line "PROMPT STARTS HERE", started from the repository root, and keep only the "Target" section of the variant being derived (delete the other one). The subject writes `brands/{brand}/kits/{variant}/DESIGN.md` and `brands/{brand}/notes/kit-{variant}.json`. Append the `gaps` of that notes file to `log/gaps.jsonl` afterwards.

For the parity reviewer (Task 4 Step 4): in `v4`, a statement of which tokens a component takes, when the resolved theme or the v3 kit implies it, is not a new decision; a rule that v3 does not hold is. In `v2`, a decision listed in the closing comment is a permitted absence, not a contradiction.

PROMPT STARTS HERE

The brand `{brand}` has an approved brand kit, made of a root file and several task files. Your job is to rewrite it in a different file structure, as one file. The decisions stay exactly the same; only the structure changes.

Paths are relative to the repository root you were started in. Everything you write is in English.

## What you may read

You work as the agent of a project that consumes Udixio's published packages. You may read only:

- The source kit: every file under `experiments/design-agent-step0/brands/{brand}/kits/v3/`.
- The theme: `experiments/design-agent-step0/brands/{brand}/theme.config.ts`.
- The file you write yourself.
- The Udixio documentation served at `http://localhost:4321`. Start from `http://localhost:4321/llms.txt`. Its links point to `https://ui.udixio.fr`: fetch the same path on `http://localhost:4321` instead, never the public site. Component and data pages exist as markdown: append `.md` to the URL, and use the React variant (`.react.md`, for example `http://localhost:4321/components/button.react.md`). The site is already running: never start, stop or restart it.
- The installed packages in `experiments/design-agent-step0/shared/node_modules`: their published files (type declarations, shipped docs, manifests).
- The `udixio-ui-usage` skills, if your harness offers them.

Everything else in the repository is off limits: `packages/`, `apps/`, `docs/`, the scripts' sources, other brands, other runs and other kits. If you are stuck and nothing above answers your question, you may read further, and you must then record a gap that names what you read and why the allowed sources were not enough. Never edit anything under `packages/` or `apps/`: a defect there is recorded as a gap, not fixed.

You never edit the source kit or `theme.config.ts`. A flaw you see in either is recorded as a gap, not corrected.

## The rule: same decisions

A decision is anything the source kit tells a screen builder to do or not to do, any meaning it gives to a colour, typeface or shape, any wording rule, any statement about what material exists, and any statement about how a screen is composed.

- Add no decision. Where the source is silent, you are silent. Do not fill a section with your own taste, with generic advice or with a default.
- Change no decision. Do not soften, sharpen, generalise or reinterpret one. Keep the source's wording for rules wherever the structure allows it.
- Contradict no decision. After writing, read each source file again next to your file and check every rule of it: present with the same meaning, or deliberately absent as the target allows.
- The rules that bound the source bind you: nothing is invented (no fake logo, metric, testimonial, customer or name of a real company; missing material is a visible placeholder labelled `[placeholder]`), and motion rules call only for what Udixio's components do by themselves or what `@udixio/motion` and its tokens provide, never a duration, a curve or a custom animation.

## Target `v2`: one short root

Write `experiments/design-agent-step0/brands/{brand}/kits/v2/DESIGN.md`, and no other file in that directory.

- At most 100 lines for the whole file, front matter and closing comment included. Check with `wc -l`.
- The same front matter and the same `##` section order as the source root.
- No `Index` section and no `@design/` reference: there is no other file. Fold in what matters most from the voice, assets and surface files, under the section where it belongs; what is specific to one screen goes under `Layout`, in a line that names the screen id.
- When everything does not fit, keep the decisions that change the most screens and drop the rest. Drop a decision whole; never shorten it into a vaguer one.
- End the file with one HTML comment that lists what was dropped, one item per line, each item being only the heading under which the decision stood in the source (for example `Shapes`, or the title of a screen's section). Name no file and no path, and do not restate the dropped rule: a reader of this file must learn neither what was dropped nor that other files exist.

## Target `v4`: one long file in the community style

Write `experiments/design-agent-step0/brands/{brand}/kits/v4/DESIGN.md`, and no other file in that directory. This is the style of the long `DESIGN.md` files published for well-known products: one self-contained document, read whole, that catalogues the system. No size limit.

- Front matter: `name`, `description`, and the resolved tokens of the theme (colours, typography, shape, and spacing if the theme defines it), not only its inputs.
- Every section of the standard, in this order, none omitted: `Overview`, `Colors`, `Typography`, `Layout`, `Elevation & Depth`, `Shapes`, `Motion`, `Voice & Content Strategy`, `Components`, `Do's and Don'ts`.
- Full token tables copied from the resolved theme: every colour role with its light and its dark value, the whole type scale, the shape scale, and any other scale the theme resolves. Resolve the theme with `loader()` of `@udixio/theme`, from the install in `experiments/design-agent-step0/shared/node_modules`, applied to the brand's `theme.config.ts`; find how to call it in the documentation or in the package's published types. Copy the values the loader returns; never compute, round or guess one. If you cannot resolve the theme this way, record a gap and say in your reply what you did instead. Leave no script behind in the repository.
- Per-component styling under `Components`: for each Udixio component a screen of this brand would use, which tokens it takes under this theme (colour roles, type role, shape) and which of the source kit's rules apply to it. State only token usage that the resolved theme or the source kit already implies: what the component takes by default under this theme, or what a source rule says about it. Write no rule the source kit does not hold; a component the source says nothing about gets its tokens and nothing else.
- All the content of the voice, assets and surface files, folded in whole: voice under `Voice & Content Strategy`, assets where they belong, and each screen's composition under `Layout`, in a subsection that names the screen id.
- No `Index` section and no `@design/` reference: there is no other file.
- A section for which the source kit has no decision still appears, and holds only its token table or one line saying the brand sets no rule there.

## Notes

Write `experiments/design-agent-step0/brands/{brand}/notes/kit-{variant}.json`:

```json
{ "reads": [], "gaps": [], "decisions": [] }
```

- `reads`: every URL you fetched and every file you read, as strings, in order.
- `gaps`: one entry each time the documentation did not answer, you guessed, you read something outside the allowed list, a command failed, or the source kit was ambiguous or contradicted itself.
- `decisions`: the structural choices you made, one short sentence each: where each source file's content went, and (for `v2`) what was dropped and why it ranked last. It must hold no brand decision, since you make none.

A gap has exactly this shape:

```json
{
  "run": "{brand}/{variant}/kit",
  "category": "docs|engine|component|agent-habit",
  "summary": "…",
  "evidence": "url, file:line or check id",
  "workaround": "…|null"
}
```

- `run` is always `"{brand}/{variant}/kit"`.
- `category` is one of four strings: `docs` (the documentation was missing, wrong or unclear), `engine` (the theme, Tailwind or motion packages or their tooling could not do something or misbehaved), `component` (a component is missing or cannot do what was needed), `agent-habit` (you guessed, or fell back on a default, where the brand asked for something else).
- `summary` is one sentence saying what was missing or wrong.
- `evidence` is the URL, the `file:line` or the command output that shows it.
- `workaround` is what you did instead, or `null` (the JSON value) when you did nothing.

## Done when

The one target file exists and nothing else in its directory; it is within its limit; you have re-read every source file against it and found no added, changed or contradicted decision; the notes file is valid JSON. Reply with the file's line count, what was dropped (for `v2`) and the number of gaps.
