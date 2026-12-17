# Lab home

A copy of what the design-agent trials need outside this folder, so that they can run on another machine.

- `bases/`: the projects a trial starts from (`blank-motion-dev`: a new site; `pavexa-existing`: the existing Pavexa site for a redesign; `pavexa-existing-map` and `pavexa-journal`: the same with its site map and the Vite change journal). Run `npm install` in a base before a trial uses it.
- `quota/`: the trial scripts. They expect the lab home at `L=~/udixio-design-lab`: copy `bases/` there, put these scripts in `$L/.quota/`, and fix the paths `L`, `X` (this folder) and `W` (the worktree of `feat/design-page-goal`) at the top of each script.
- The `@udixio/design-check` package a trial installs is packed from `feat/design-page-goal` (`npx vite build && npm pack` in `packages/design-check`), into `$L/packs/<date>-<sha>/`.
- Trials need the `claude` CLI signed in, Node, and the doc site on `http://localhost:4321` (`UDIXIO_DOCS_URL`). The cost in `turns/NN.json` is cumulative across turns: read the last turn, never the sum.
