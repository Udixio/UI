# Design agent step 0: experiment

An isolated experiment that measures how well an AI agent can brand and build screens with today's Udixio packages. See `docs/superpowers/specs/2026-12-01-udixio-design-agent-design.md` and the plan `docs/superpowers/plans/2026-12-01-design-agent-step0.md`.

## Layout

- `template/`: the consumer app, built as `/get-started/react` says on the local doc site. Nothing else is added to it.
- `scripts/pack.mjs`: builds the six workspace packages through Nx and packs them into `tarballs/`.
- `shared/`: the one install every run links to, from the tarballs (`overrides` pin every `@udixio/*` to its tarball).
- `scripts/verify-install.mjs`: checks that every `@udixio/*` in the shared install comes from a local tarball.
- `scripts/new-run.mjs`: creates `runs/<brand>/<variant>/<screen>/` from `template/`, the brand's `theme.config.ts`, the brand's `head.html` when it has one (font-loading lines inserted in the run's `index.html`, for every variant) and one kit variant.
- `specimen/App.tsx`: the specimen page every brand gets before its screen runs (type roles, colour roles, buttons, a card, a text field); `scripts/specimen.mjs` builds it as run `<brand>/v1/specimen` and captures it into `shots/<brand>/v1/specimen/`.
- `scripts/check-run.mjs`: the deterministic checks of a run, one rule per id of spec §6.4; writes `check.json` in the run and counts the findings per rule. Its fixtures are in `scripts/fixtures/check/`.
- `briefs/<brand>.md`: the client brief of each brand, with its three screens and their sample data.
- `protocol/`: the prompt templates sent to the subject agents (`kit-author-prompt.md`, `kit-derive-prompt.md`, `builder-prompt.md`); each opens with the controller's instructions for filling it.
- `log/gaps.jsonl`: one JSON object per gap in the docs, the engine, a component or the agent's habits.

## Commands

```bash
node scripts/pack.mjs                       # build and pack the six tarballs
(cd shared && npm install)                  # install them once
node scripts/verify-install.mjs             # fails unless every @udixio/* is from a tarball
node scripts/new-run.mjs <brand> <variant> <screen>
node scripts/specimen.mjs <brand>           # build and capture the brand's specimen page
node scripts/check-run.mjs <runDir>        # writes <runDir>/check.json, counts per rule
node --test --test-concurrency=1 scripts/*.test.mjs  # one file at a time: the browser tests share port 5199
```

A run is built with `npx vite build` inside its directory.

Packages are built with `--skip-sync`, because the base branch's workspace is out of sync (see `log/gaps.jsonl`).
