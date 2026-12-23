This repository is Udixio UI: a Material Design 3 component library with a framework-agnostic core (`@udixio/core`) and React, Angular and Svelte adapters, plus the theme engine (`@udixio/theme`), the Tailwind plugin (`@udixio/tailwind`), the animation package (`@udixio/motion`), icons, an MCP server, and the documentation site (`apps/doc`).

This file holds the repository's rules. An agent's own memory only holds temporary notes about work in progress: a lasting rule goes here. A folder with its own rules has its own `AGENTS.md` (`apps/doc`, `packages/ui-angular`).

## Code

- Follow SOLID. Keep each module to one responsibility, with clear interfaces between them.
- No hardcoded values, no shortcuts that leave technical debt: fix the cause, not the symptom.
- A component's behaviour, styles and contract live once in `@udixio/core`; the adapters stay thin and idiomatic. React is the reference adapter: Angular and Svelte follow it, and a component change keeps all three in parity (`docs/component-authoring.md`, `docs/component-behavior.md`).
- Style with Tailwind classes and the theme's tokens, never raw CSS files or hardcoded radii, spacings or colours. Only what has no utility goes in a Tailwind v4 `@utility` that reads the theme's variables.
- Animation: `@udixio/motion` on WAAPI is the direction; anime.js stays only for the SVG morph and the easings it provides; the controllers still on Motion are legacy. Before adding, restoring or replacing an animation, ask the maintainer about the engine and the mechanism (a layout/FLIP or a plain tween).
- Everything in the repository is in English: code, comments, commit messages and docs.
- A change is finished when its tests pass, type checks add no error, it is formatted, the docs in `apps/doc` are up to date, and, for anything visual, it has been looked at in a browser (see "Checking").

## Working with the maintainer

- Talk to the maintainer in French.

## Checking

- Run the checks yourself rather than handing them back: start the doc site, look at the result in a browser (Playwright, or Chrome through the Claude extension), in light and dark, and with reduced motion when there is animation.
- After a change that can be seen, run `npx nx run visual:test-visual`: it compares every component example with its reference image in the three frameworks (`apps/visual/README.md`). Write the images again (`visual:references`) only for a change that is wanted, after looking at each one.
- Never claim "no regression" from tests and an HTTP 200 alone: client-only effects (indicators, focus, animation) never show in server output. After a redesign, diff the old style and behaviour files against the git baseline (`git show <ref>:<file>`) and read every conditional branch.
- Nothing type-checks `apps/doc` (see its `AGENTS.md`): after renaming or retyping a public prop, grep `apps/doc` for the old name.

## Tests

- Every feature is tested: unit tests for its logic, and a browser test for what a user sees or does with it.
- Test behaviour through the public interface. Replace with mocks or spies only what is outside the repository (network, clock, disk), never the project's own modules, so that a refactoring does not break tests whose behaviour did not change. This applies to new tests; existing ones are not rewritten for it.
- Whoever writes the code writes its tests. Subagents run only light checks and targeted tests. The orchestrator runs heavy checks serially after each coherent batch to avoid saturating the machine. Use `--parallel=1` or 2 for Nx and run one browser test file at a time.

## Git

- Each agent works and may commit in its own Git worktree on a branch based on the maintainer's current branch. Parallelise independent work and coordinate edits to the same files before merging.
- When the work is finished and verified, merge its branch into the maintainer's current branch. Preserve any uncommitted changes in the maintainer's checkout; if they prevent a safe merge, stop and ask. Do not switch that checkout's branch or use `git stash`, `git restore`, `git checkout -- <file>`, or `git reset` there.
- Check the contents of each commit. Use Conventional Commits (they drive versioning and the changelog) and name branches by kind (`feat/*`, `fix/*`, `refactor/*`, `docs/*`, `chore/*`).

## Subagents

Set `model` and `effort` explicitly for every subagent:

- Implementation and review fixes: Haiku, effort `high` to `max`
  depending on difficulty.
- Reviews and similar checks: Sonnet, effort `high`. Review tasks that
  carry logic or an interface; mechanical tasks are covered by the final
  review.
- Significant design decisions involving architecture, public interfaces,
  visual or motion direction, or product and UX wording: Fable 5.2
  (`model: fable`), effort `medium`. Maintain a dialogue and ask the
  maintainer only what they must decide. Routine choices and decisions
  already in the spec stay with the implementer.
- Advanced research and difficult root-cause debugging: Opus, effort
  `medium`.

- Give each agent the context and project rules its task needs, including docs controls, theme tokens and the animation engine when relevant.

## Docs

- `docs/component-authoring.md` is how a component is written across core and adapters, `docs/component-behavior.md` how its behaviour is shared, `docs/motion/` the animation package. Specs go in `docs/superpowers/specs/`, plans in `docs/superpowers/plans/`, reports in `docs/superpowers/reports/`.
- The spec changes only when a decision it records changes.
