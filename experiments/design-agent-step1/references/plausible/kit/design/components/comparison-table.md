# ComparisonTable (team-built)

A real `<table>` that compares rows across two to four columns: plans against each other, or Tamis against another tool.

## When to use
- The detailed features of the three plans; the factual comparison with the big free tool.
- Not for layout, and not for fewer than three rows (use a list).

## Structure
- `<caption>` stating the subject, `<thead>` with `<th scope="col">`, `<th scope="row">` for each row label, grouped rows with a group header row.
- Cells carry words or numbers, never an icon alone: "Inclus", "Non inclus", "5 membres". A check or a dash may accompany the word.
- Row labels in `text-body-large`, values in `text-body-large` with `tabular-nums` for numbers; borders in `border-outline-variant`.
- The column of the plan under consideration may sit on `bg-surface-container-low`, never in a loud colour.

## Brand customisation
- On a phone the table keeps its structure: it scrolls horizontally inside a labelled region with the first column sticky, or it becomes one stacked list per plan; the words never disappear.
- A comparison with another tool uses only facts the team can show (script weight, cookies, consent banner, hosting, setup time) and states the date it was last checked.
- No ranking stars, no "winner" label.

## Keep
- Native table semantics are the accessibility; do not rebuild it from `div`s.
- Values stay in sync with the plan data and the proofs; there is one source.
