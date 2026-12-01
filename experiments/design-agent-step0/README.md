# Design agent step 0: experiment

An isolated experiment that measures how well an AI agent can brand and build screens with today's Udixio packages. See `docs/superpowers/specs/2026-12-01-udixio-design-agent-design.md` and the plan `docs/superpowers/plans/2026-12-01-design-agent-step0.md`.

## Layout

- `template/`: the consumer app, built as `/get-started/react` says on the local doc site. Nothing else is added to it.
- `scripts/pack.mjs`: builds the six workspace packages through Nx and packs them into `tarballs/`.
- `shared/`: the one install every run links to, from the tarballs (`overrides` pin every `@udixio/*` to its tarball).
- `scripts/new-run.mjs`: creates `runs/<brand>/<variant>/<screen>/` from `template/`, the brand's `theme.config.ts` and one kit variant.
- `log/gaps.jsonl`: one JSON object per gap in the docs, the engine, a component or the agent's habits.

## Commands

```bash
node scripts/pack.mjs                       # build and pack the six tarballs
(cd shared && npm install)                  # install them once
node scripts/new-run.mjs <brand> <variant> <screen>
node --test scripts/new-run.test.mjs        # tests of the run scaffolding
```

A run is built with `npx vite build` inside its directory.

Packages are built with `--skip-sync`, because the base branch's workspace is out of sync (see `log/gaps.jsonl`).
