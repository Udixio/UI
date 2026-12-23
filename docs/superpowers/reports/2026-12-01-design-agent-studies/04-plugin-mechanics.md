# Study 04: Plugin mechanics and project adaptation

Date: 2026-12-01. Scope: how the Udixio agent plugin should adapt to any project type (React, Angular, Svelte, any meta-framework), and the mechanics of the plugin itself on Claude Code and Codex. Every claim cites a primary source or a file in the repository; anything not checked against a primary source is marked **[unverified]**.

---

## 0. Summary of the recommendation

1. **One consumer plugin, renamed by role, keeping the dual-manifest tree** (`.claude-plugin/` + `.codex-plugin/`, skills in the open Agent Skills format). The current `udixio-ui-usage` skills stay as the API-correctness layer. Design skills sit on top of them.
2. **Use passive context as well as skills.** Vercel measured that a docs index in `AGENTS.md` reached 100 % where skills peaked at 79 %, and that a skill went unused in 56 % of cases. So the plugin's `setup` skill writes a short **managed block** in the project's `AGENTS.md`/`CLAUDE.md`, like the one Next.js writes. A `SessionStart` hook adds the detected project profile to the context.
3. **One zero-dependency Node script, `udixio-agent.mjs`**, does the deterministic work: `detect` (project profile), `inventory` (the project's own components), `lint` (token and brand drift), `docs` (resolves doc URLs and the installed version). Skills call it, hooks call it, CI can call it. This is the pattern Hallmark (`sloplint.mjs`, `lint-hook.mjs`) and Impeccable (one launcher, a `hook` verb) follow.
4. **Knowledge sources, by authority:** first the installed package (TSDoc `.d.ts`, README, `motion-manifest.json`, and later version-matched docs shipped in the package), then the live `.md` mirror. The plugin bundles only a small generated index that CI checks for freshness. It bundles no prose.
5. **Advisory hooks:** `PostToolUse` on Edit/Write runs a fast lint, and `Stop` runs a deep pass. They stay silent outside Udixio projects, never block, and can be turned off from the project config.
6. **Browser verification:** the plugin requires no browser MCP. A `verify` skill takes the first tool it finds: an existing Playwright/Chrome DevTools MCP or Claude in Chrome, then the project's own `@playwright/test`, then `npx playwright`. It captures light, dark and reduced-motion states and hands the screenshots to a read-only **critic subagent**.
7. **Measure it** with `claude plugin eval`: with-plugin vs no-plugin baseline, triggering, and outcomes, per framework.

---

## 1. Existing plugins: what is there and what to keep

### 1.1 `plugins/udixio-ui-usage` (v0.2.1)

Layout (from the repository):

```
plugins/udixio-ui-usage/
├── .claude-plugin/plugin.json        # name, version, description, author, homepage, repository, license, keywords
├── .codex-plugin/plugin.json         # same + "skills": "./skills/", "interface" {displayName, shortDescription, longDescription, developerName, category, capabilities, defaultPrompt}
├── README.md
├── references/{react,angular,svelte}-conventions.md   (18–22 lines each)
└── skills/{consume-component,review-usage,migrate-to-udixio}/
    ├── SKILL.md
    └── agents/openai.yaml            # Codex binding: display_name, short_description, default_prompt
```

The repository root holds `.claude-plugin/marketplace.json` (Claude Code) and `.agents/plugins/marketplace.json` (Codex: `source: {source: "local", path}`, `policy {installation, authentication}`, `category`).

**Keep:**
- **Installed typings beat the live docs on any conflict.** Docs reflect the latest release, while the `.d.ts` matches the installed version exactly (`consume-component/SKILL.md`).
- **The framework-narrowed markdown mirror:** `/components/<slug>.<react|angular|svelte>.md`, and `@parent` routes a sub-component to its family page. Narrowing removes the main cause of cross-framework API mistakes. Checked live: `components.md`, `components/button.react.md` and `components/switch.svelte.md` answer 200 with `text/markdown`.
- **Discovery by role from the live catalog** (`components.md`) instead of a static mapping table (`migrate-to-udixio`).
- **The motion rules:** `timing` takes tokens only, the fast spatial spring is never used on sizes, no own CSS transitions over a component's motion, and `motion-manifest.json` is the list of valid names.
- **The review discipline** (`review-usage`): report a finding only with a line and a rule, separate defects from risks, and say so plainly when the code is correct.
- **Dual manifests with no symlinks, one skill tree.** This is still the right portability choice (section 2.2).

**Defects found while reading, to fix in passing:**
- `skills/consume-component/SKILL.md` has the heading `## Apply framework conventions` twice in a row.
- `references/react-conventions.md` says React `>19`. `packages/ui-react/package.json` dev-depends on `^19.1.1`, so the reference should read `>=19`.
- `migrate-to-udixio` sends Svelte users to `https://ui.udixio.fr/get-started/svelte.md`, which returns **404**. `apps/doc/src/data/pages/get-started/` only has `react.mdx`, `angular.mdx` and `introduction.mdx`. **This is a docs gap, and it must be fixed in the docs first (the maintainer's rule).**
- `apps/doc/src/data/pages/agents.mdx` still says "React **and** Angular" and lists only `.react`/`.angular`. Svelte is missing, and the page does not cover the theme or customisation at all.
- `apps/doc/public/llms.txt` and the `/motion-manifest.json` route exist on `feat/anime` only: both answer **404** in production today. The plugin must not depend on them until they are deployed.
- The React get-started page wires `vitePlugin` from `@udixio/theme`. The repository also has a newer `udixio()` Vite plugin at `@udixio/tailwind/vite` (`packages/tailwind/src/vite/index.node.ts`). When that is published, the docs, and then the plugin, must follow.

### 1.2 `plugins/udixio-ui-governance` (v0.5.0)

This is the maintainer-side plugin: 11 skills, 8 references (`quality-gates.md`, `audit-contract.md`, `public-api-standard.md`, …) and Python scripts (`component_inventory.py`, `validate_api_docs.py`, `validate_audit_report.py`, with tests).

**Patterns to reuse in the consumer plugin:**
- **A report contract with a validator script** (`audit-contract.md` + `validate_audit_report.py`). It makes outputs checkable. The consumer `critique`/`review` skills should emit the same kind of structured report.
- **Scripts that check the plugin against the repository** (`validate_api_docs.py`). The same idea becomes the CI freshness check of section 4.
- **An `evolve-governance` skill that maintains the plugin itself.** The consumer plugin needs an equivalent maintainer note, or it should be covered by `evolve-governance`.

**Do not reuse:** Python. Consumer machines are guaranteed to have Node (every target framework needs it), not Python. Hallmark states the same rule: "Add no dependencies", Node tools only (`Nutlope/hallmark/AGENTS.md`).

**Drift observed:** the governance Codex manifest has version `0.5.0+codex.20260920075953` while the Claude manifest has `0.5.0`. Add a CI check that both manifests and both marketplaces agree on name, version and description.

---

## 2. Plugin capabilities in December 2026

### 2.1 Claude Code

Source: Plugin manifest reference https://code.claude.com/docs/en/plugins-reference, Plugin components https://code.claude.com/docs/en/plugins/components, Hooks https://code.claude.com/docs/en/hooks, Skills https://code.claude.com/docs/en/skills.

| Component | Default location | Relevance for Udixio |
|---|---|---|
| Skills | `skills/<name>/SKILL.md` | Main vehicle. Frontmatter: `description`, `when_to_use`, `allowed-tools`, `context: fork` + `agent`, `model`, `effort`, `paths` (globs that activate the skill), `hooks`, `disable-model-invocation`, `user-invocable`, `arguments`. |
| Dynamic context (`` !`cmd` ``) in a skill | in the skill body | Runs the detector **before** the model reads the skill, so the project profile is injected automatically. A non-zero exit **aborts the whole invocation**, so the script must always exit 0. Administrators can turn this off (`disableSkillShellExecution`). |
| `${CLAUDE_SKILL_DIR}`, `${CLAUDE_PLUGIN_ROOT}`, `${CLAUDE_PLUGIN_DATA}`, `${CLAUDE_PROJECT_DIR}` | substituted in skill, agent and hook content | Bundled scripts can run without hardcoded paths. `PLUGIN_DATA` survives updates and suits caches (for example a docs cache). These variables are **not** in the Bash tool's environment: they are written in the Markdown and substituted at load. |
| Commands | `commands/` | Legacy format. Prefer skills. |
| Agents (subagents) | `agents/*.md` | Plugin agents support `name, description, model, effort, maxTurns, tools, disallowedTools, skills, memory, background, isolation, color`. They **ignore** `hooks`, `mcpServers` and `permissionMode`. Use this for a read-only `ui-critic`. |
| Hooks | `hooks/hooks.json` | Types `command`, `http`, `mcp_tool`, `prompt`, `agent`. `PostToolUse` cannot block: exit 2 shows stderr to Claude, and `hookSpecificOutput.additionalContext` injects text (10,000-character cap). `Stop` can return `decision: "block"` with a `reason` to keep Claude working. On `SessionStart`, stdout and `additionalContext` go into the context. Matchers: exact names, `|` lists, or regex. The `if` field takes permission syntax (`Edit(*.tsx)`). `async` and `asyncRewake` exist. |
| MCP servers | `.mcp.json` or `mcpServers` | Possible, but section 5 recommends against bundling one. |
| Output styles | `output-styles/` | Not useful here: they change Claude's prose, not the UI it writes. |
| `bin/` | on the Bash `PATH` | Would expose `udixio-agent` as a bare command. **Caveat:** "claude.ai and Cowork don't install a plugin that has a top-level `bin/` directory". Use `scripts/` + `${CLAUDE_PLUGIN_ROOT}` instead. |
| `userConfig` | in `plugin.json` | Typed options (`string\|number\|boolean\|directory\|file`, `options` pickers since v2.1.271, `sensitive`). They reach skills as `${user_config.KEY}` and hooks as `CLAUDE_PLUGIN_OPTION_<KEY>`. They are **per user** and live in `settings.json`. |
| `dependencies` | in `plugin.json` | A design plugin could depend on `udixio-ui-usage` (Claude Code only, see 2.2). |
| `engines`, `network.hosts` | in `plugin.json` | `network: { hosts: ["ui.udixio.fr"] }` documents the WebFetch target (it allows or blocks nothing). `engines` breaks Claude Code v2.0.15–v2.1.75. |
| `workflows/`, `experimental.monitors`, `experimental.evals` | | Monitors do not start under `-p`. **Evals** (`claude plugin eval`) are the tool for measuring the plugin (section 7). |
| `claude plugin validate [--strict]` | | Add it to CI. |

Skill descriptions are cut at **1,536 characters** (`description` + `when_to_use`). The open spec caps `description` at 1,024, so the portable limit is 1,024. Keep `SKILL.md` under 500 lines and move the rest into reference files. After compaction, only the first 5,000 tokens of each invoked skill are re-attached.

### 2.2 Codex

Sources: hooks https://learn.chatgpt.com/docs/hooks (the old developers.openai.com/codex/hooks URL redirects there), plugin building guide https://developers.openai.com/plugins/build/plugins, plugins overview https://learn.chatgpt.com/docs/plugins.

- **Manifest:** the guide now treats a **root `plugin.json`** as canonical and `.codex-plugin/plugin.json` as a "compatibility overlay, used when root `extensions.com.openai` is absent". The overlay holds `skills`, `apps`, `hooks` (legacy), `interface` (`displayName`, `shortDescription`, `longDescription`, `developerName`, `category`, `capabilities`, `websiteURL`, `defaultPrompt`, `brandColor`, `logo`, …) and **`onboardingSkill`**, a skill run after install. That last field is ideal for the Udixio `setup` skill. **The current repository uses the overlay only, which still works. Migrating to a root `plugin.json` with `extensions.com.openai` needs a check that Claude Code ignores a root `plugin.json` [unverified: the Claude docs say a manifest is read from `.claude-plugin/plugin.json`, and the evals page says "a `plugin.json` or `.claude-plugin/plugin.json`", so a root file may be read by Claude tooling too].**
- **Marketplaces:** `$REPO/.agents/plugins/marketplace.json`, which the repository already has. `$REPO/.claude-plugin/marketplace.json` is accepted as legacy-compatible. Sources: `local`, `url`, `git-subdir`, `npm`. An **npm** source would let the plugin ship and version with the packages.
- **Hooks:** `PreToolUse, PermissionRequest, PostToolUse, PreCompact, PostCompact, UserPromptSubmit, SubagentStop, Stop, SessionStart, SubagentStart, SessionEnd, PreModelRequest, PostModelRequest, Interrupt`. Handler types are `command` and `mcp_tool` only; `prompt` and `agent` are parsed but skipped. `apply_patch` matches `Edit` and `Write`. On `SessionStart` and `UserPromptSubmit`, plain stdout becomes developer context. `PostToolUse` with `decision: "block"` replaces the tool result with feedback. Plugins can bundle `hooks/hooks.json`, and commands receive `PLUGIN_ROOT`/`PLUGIN_DATA` plus **`CLAUDE_PLUGIN_ROOT`/`CLAUDE_PLUGIN_DATA` for compatibility**, so one hook script can serve both harnesses.
- **Hook limits:** hooks must be **trusted via `/hooks`** before they run, and again after each change. Plugin hooks are "supported only for plugins installed manually in the Codex desktop app, and they aren't eligible for the public directory" (building guide). **So on Codex, hooks are a bonus. The design quality cannot depend on them.**
- **Skills:** Agent Skills format with `agents/openai.yaml`. Impeccable also ships Codex subagents as `skills/<skill>/agents/*.toml` (`pbakaus/impeccable/.agents/skills/impeccable/agents/impeccable_finish_reviewer.toml`). **[unverified against Codex docs: the skills page URL tried, learn.chatgpt.com/docs/skills, returned 404.]**
- **No `userConfig` equivalent was found** for Codex plugins. Cross-harness configuration must live in a **project file**.

### 2.3 Other harnesses and the open standard

- **Agent Skills spec** (https://agentskills.io/specification): `name` (≤ 64, matches the directory), `description` (≤ 1,024), `license`, `compatibility`, `metadata`, `allowed-tools` (experimental). Directories: `scripts/`, `references/`, `assets/`. Claude Code says that outside Claude Code only `name`, `description`, `license`, `compatibility`, `metadata` and `allowed-tools` are accepted. **Rule: portable skills use only these keys. Claude-only keys (`paths`, `context: fork`, `hooks`) are added only where losing them elsewhere does no harm.**
- **Distribution beyond Claude and Codex:** Hallmark installs with `npx skills add nutlope/hallmark -g` **[unverified: the CLI comes from search results, not its docs]**. Impeccable commits generated copies of the same skill for about 15 harnesses (`.claude/`, `.codex/`, `.cursor/`, `.agents/`, `.gemini/`, `.github/`, `.grok/`, `.kiro/`, …; repository tree). A single source tree is enough for Udixio. Cursor, Copilot and Gemini users fall back to the `AGENTS.md` managed block plus the markdown mirror, which is the zero-install path.

### 2.4 How Hallmark and Impeccable ship detectors and hooks

| | Hallmark (Nutlope/hallmark, v2.0.0) | Impeccable (pbakaus/impeccable, v4.12.1) |
|---|---|---|
| Claude plugin | `.claude-plugin/plugin.json` + marketplace entry `source: "./skills", strict: false, skills: ["./hallmark"]`: **skills only, no plugin hooks** | `plugin.json` with `"skills": "./.claude/skills/"`: **skills only, no plugin hooks** |
| Detector | `scripts/sloplint.mjs` (static) + `sloplint-render.mjs` (rendered), Node with **no dependencies**; the browser path uses `puppeteer-core` + system Chrome when present | Before 4.x, a Node CLI; **now a native binary** behind a shell launcher (`scripts/impeccable`, "Never needs Node"), checked against `engine-checksums.txt`, downloaded on first run |
| Hook install | **Opt-in** script `install-hook.mjs` writes a `PostToolUse` entry (`Write\|Edit\|MultiEdit`, timeout 10) into `.claude/settings.json` with an atomic write and `--remove`/`--print` | The `/impeccable hooks` command writes project hooks per harness (`.claude/settings.local.json`, `.codex/hooks.json`, `.cursor/hooks.json`, `.github/hooks/impeccable.json`, …) |
| Hook behaviour | `lint-hook.mjs`: reads stdin JSON, filters by extension, **only in projects marked by a `.hallmark` folder**, runs the floor tier with a 4 s timeout, returns at most 10 findings as `additionalContext`, **always exits 0 ("advises and never blocks")** | Immediate tier on `PostToolUse` (5 s timeout); **full deep pass on `Stop`** (30 s), deduplicated against what the edits already reported; `SessionStart` prep; config in `.impeccable/config.json` (`hook.enabled`, `hook.quiet`, `detector.ignoreRules`), plus a gitignored `config.local.json` for per-developer consent |
| Scanned files | `.html .css .jsx .tsx .vue .svelte .astro` | the same + `.scss .sass .less`, and `.ts/.js` when a `PRODUCT.md`/`DESIGN.md`/`.impeccable` exists |

**Lessons for Udixio:**
1. Both ship the detector as a **skill script** and make hooks **opt-in, per project**. This avoids Codex's trust and directory restrictions and keeps installation uniform across harnesses.
2. A **project marker** keeps hooks silent elsewhere. For Udixio the marker comes free: a `@udixio/ui-*` dependency in the nearest `package.json`.
3. **Split tiers:** a fast, unambiguous per-edit check and a deep pass on Stop. Never block.
4. **Zero dependencies.** Hallmark's Node-only rule fits Udixio, because every consumer has Node. Impeccable's native binary is overkill here.

---

## 3. Project detection

### 3.1 What to detect and the signals

All signals are read from files. Nothing is executed. Start from the nearest `package.json` above the edited file (in monorepos, each package has its own).

| Dimension | Signals (in priority order) |
|---|---|
| **Udixio adapter** | `@udixio/ui-react` / `ui-angular` / `ui-svelte` in dependencies, and the installed version from `node_modules/<pkg>/package.json` (follow pnpm symlinks). Also `@udixio/theme`, `@udixio/tailwind`, `@udixio/motion`. |
| **Framework** | `react` + `react-dom`; `@angular/core` + `angular.json` (or Nx `project.json` with `@angular-devkit`/`@nx/angular` executors); `svelte` (version ≥ 5 for runes). |
| **Meta-framework / bundler** | Next: `next` + `next.config.{js,mjs,ts}`, `app/` vs `pages/` (the RSC boundary matters, since a Udixio component that uses hooks needs `'use client'`; **check what `@udixio/ui-react` ships**). React Router v7 / Remix: `react-router.config.ts` or `@react-router/dev` (Remix v2: `@remix-run/*`). Astro: `astro.config.*` + `@astrojs/react`/`@astrojs/svelte` (islands: a `client:*` directive is needed for interactive components). SvelteKit: `@sveltejs/kit` + `svelte.config.js`. Vite: `vite.config.*`. Angular CLI: `angular.json` builder `@angular/build:application` (esbuild), which matters because the Angular guide runs the theme generator from an npm script instead of a bundler plugin. |
| **Tailwind version** | v4: `tailwindcss` ≥ 4 and a CSS file containing `@import "tailwindcss"` (or `@import 'tailwindcss'`), `@tailwindcss/vite` or `@tailwindcss/postcss`; the config is CSS-first (`@theme`, `@source`, `@utility`, `@plugin`), and a `tailwind.config.*` exists only if loaded with `@config`. v3: `tailwind.config.*` + `@tailwind base/components/utilities`. **Udixio requires v4: flag v3 as a blocker.** |
| **Udixio theme wiring** | `theme.config.{ts,js,mjs}` with `defineConfig` (read `sourceColor`, `outFile`, fonts, palettes, variant, contrast **by regex, never by running it**); the generated CSS (`outFile`, by default `src/udixio.generated.css`) imported after `@import 'tailwindcss'`; the `@source` lines pointing at `node_modules/@udixio/ui-*` **and** `@udixio/core` (missing them means unstyled components, `get-started/react.mdx`); `vitePlugin` / `udixio()` in `vite.config`; `ThemeProvider` and the `dynamic` class (React). Report each missing link precisely. |
| **Existing design system** | Other UI libraries: `@mui/*`, `antd`, `@chakra-ui/*`, `@mantine/*`, `@radix-ui/*`, shadcn (`components.json` + `components/ui/`), `@angular/material`/`@angular/cdk`, `primeng`, `@ng-bootstrap`, `bits-ui`, `@skeletonlabs/*`, `flowbite-svelte`, `@melt-ui`, `daisyui`, `bootstrap`. Design-token files: `DESIGN.md`, `tokens.json`/`*.tokens.json` (W3C DTCG), `@theme` blocks with custom colours, CSS custom properties `--color-*`/`--brand-*`. Fonts: `next/font`, `@fontsource/*`, Google Fonts `<link>`. |
| **Component folders** | Globs: `src/components/**`, `components/**`, `src/lib/components/**` (SvelteKit `$lib`), `app/components/**`, `src/app/shared/**`, `libs/*/ui/**`/`packages/ui/**` (monorepo), `src/ui/**`, `components/ui/**` (shadcn). Confirm by content: files that import `@udixio/ui-*` (wrappers) or export components. |
| **Agent context already present** | `AGENTS.md`, `CLAUDE.md`, `.cursor/rules`, `.github/copilot-instructions.md`, `DESIGN.md`, `PRODUCT.md`, Storybook (`.storybook/main.*`, and whether `@storybook/addon-mcp` is installed). |
| **How to run it** | Package manager from the lockfile (`pnpm-lock.yaml`, `yarn.lock`, `bun.lock`, `package-lock.json`); the `dev` script and its default port (Vite 5173, Next 3000, Angular 4200, Astro 4321, SvelteKit 5173). |
| **Dark mode and motion policy** | `darkMode`/`darkSelector` in `theme.config` (see /theme/dark-mode) and `data-motion-policy`. The verifier needs these to toggle the right thing. |

### 3.2 Output

`udixio-agent.mjs detect --json` prints one JSON profile (framework, metaFramework, adapter and version, tailwind {version, cssEntry, sources[]}, theme {configPath, sourceColor, outFile, wired: {...}}, componentDirs[], otherUiLibs[], agentFiles[], storybook, pm, devCommand, devPort, darkMode). Its rules:

- **Always exits 0.** On failure it prints `{"error": ...}`, because a non-zero exit aborts a skill that uses `!` injection.
- **Under about 1 KB of output** when used as `SessionStart` context. A human-readable `--md` variant serves the skills.
- **No dependencies:** `node:fs`, `node:path`, regex. Never parse TypeScript; a short scan is enough.
- **Tested** with fixture projects (`fixtures/react-vite`, `next-app`, `astro-islands`, `angular-cli`, `nx-angular`, `sveltekit`, `tailwind-v3-legacy`, `mui-mixed`), using `node --test` the way Hallmark does.

### 3.3 Inventory of the project's own components (the maintainer's question)

Should the agent get a register of the project's reusable components so it doesn't read their code? How agents behave today:

- Agents **find components by grep/glob, then read files.** Nothing standard tells them "this wrapper exists". They often rebuild what is already in `src/components`. This is a known pain point, and it is the reason the products below exist.
- **Storybook MCP** (https://storybook.js.org/docs/ai/mcp/overview, status: *preview*): `@storybook/addon-mcp` at `localhost:6006/mcp`, with tools `docs-list`, `docs-show`, `stories-find-by-component`, `test-run`, … It needs `features.componentsManifest: true`. Manifests exist for **React and Angular (Vite) and Vue. Svelte has none.** Storybook also recommends a line in `AGENTS.md` pointing at it. This is evidence that a component manifest works as agent context. It is also evidence that this support is uneven across Udixio's three frameworks.
- **shadcn MCP** (https://ui.shadcn.com/docs/mcp): the registry declared in `components.json` serves as the index of usable components.

**Recommendation:**
- `udixio-agent.mjs inventory` writes **`.udixio/components.md`**, a generated, committed-or-gitignored index. Each row holds the component name, the path, the framework, the wrapped Udixio component (from imports), the props signature (the exported `Props`/`@Input()`/`$props()` line, truncated) and the first TSDoc line. It is regenerated by the `setup`/`build-ui` skills and refreshed on `Stop` when a component file changed.
- The **`AGENTS.md` managed block points at it**: "Before creating a component, read `.udixio/components.md`; reuse a wrapper if one fits." Pointing at the file instead of inlining it is the Vercel lesson: a passive index beats an optional skill.
- When Storybook MCP is present (React or Angular), **say so in the profile** and let the agent use it. Don't duplicate it.
- Mark the gain as a **hypothesis to measure** with the plugin evals (section 7): count wrappers reused vs re-created, with and without the index.
- Make the inventory format compatible with the DESIGN.md `components` section if study 0x adopts DESIGN.md (`google-labs-code/design.md`: "A format specification for describing a visual identity to coding agents", 29k stars, alpha; spec details in the dedicated study).

---

## 4. Keeping plugin knowledge in sync with the docs

| Option | Pros | Cons |
|---|---|---|
| **A. Live fetch of the `.md` mirror** (today) | Always current; no duplication; framework-narrowed URLs already exist; any agent can use it with no install | Network and `WebFetch` required (sandboxes and offline setups fail); docs describe the **latest** release, possibly ahead of the installed one (two `-next` channels today); production can lag the branch (`llms.txt` and `motion-manifest.json` 404 today); each fetch costs a round-trip and tokens; a summarising fetch tool can paraphrase the page |
| **B. Copy the docs into the plugin at build time (CI)** | Offline; reviewable in the PR | **Version skew is worse:** the plugin version ≠ the installed package version; duplicates prose the maintainer wants in one place ("the agent draws on the docs but must not become them"); `@udixio/mcp` was deprecated for this exact snapshot drift (`packages/mcp/README.md`) |
| **C. Read the installed package's shipped files** | Version-exact, offline, already used for `.d.ts` and `motion-manifest.json` | Today only the API and motion are shipped; guides, the theme API and customisation recipes are not |
| **D. Ship version-matched docs inside the npm packages** (Next.js model) | Version-exact **and** complete, offline; the plugin stays thin; Next.js does exactly this (`node_modules/next/dist/docs/` + a managed `AGENTS.md` block, https://nextjs.org/docs/app/guides/ai-agents) | Package size (it only alerts, per the project's weight rule); needs a build step that exports the MDX as `.md` per package |
| **E. A small generated index bundled in the plugin** | Gives the plugin a table of contents (slugs, URLs, which page answers which question) without prose; cheap to keep fresh | Must be regenerated: CI fails when stale |

**Recommendation: C + D as the authority, A as the fallback and for "latest" news, E for routing. Never B.**

1. **Short term:** keep A and C as they are. Add E: generate `plugins/<p>/references/doc-index.json` from `apps/doc/src/data/pages/**` and the component catalog. It holds URLs, titles and one-line descriptions only, the same source as `components.md`/`llms.txt`. A CI job (in `pr-validation.yml`) regenerates it and fails on `git diff --exit-code`, the way Hallmark checks `themes/index.json`.
2. **Medium term (D):** build the doc pages for theme, customisation and get-started into `.md` files under `dist/docs/` of `@udixio/ui-*` (each adapter gets its own framework-narrowed copy) and `@udixio/theme` (theme API). The **existing route code** (`apps/doc/src/lib/component-markdown.ts`, `[...url].md.ts`) already produces this markdown, so reuse it instead of a second renderer. The skills then read `node_modules/@udixio/<pkg>/dist/docs/...` first and fetch the web only when that is missing.
3. **Version guard:** `udixio-agent.mjs docs <topic>` resolves the path in the installed package if it exists, or the URL otherwise, and **prints the installed version next to it**. When it falls back to the web, it warns that the page describes the latest release.
4. **Deploy the doc site from the branch that publishes the packages,** or add a check that `llms.txt` and `motion-manifest.json` answer 200 in production. Today they return 404.

This respects "docs first": every guidance change lands in `apps/doc`. The plugin carries only **workflow** (how to use the docs, the detector, the verifier) and a generated index.

---

## 5. Browser verification options

| Option | Strengths | Weaknesses | Source |
|---|---|---|---|
| **Playwright MCP** (`@playwright/mcp`) | Accessibility-tree snapshots (`browser_snapshot`), screenshots, `--headless --isolated`, `--caps vision`; Claude Code: `claude mcp add playwright npx @playwright/mcp@latest`; Codex via `codex mcp add` | Large tool schemas and trees in context; the README itself says the **CLI + skills is more token-efficient** for coding agents; "not a security boundary" | https://github.com/microsoft/playwright-mcp |
| **playwright-cli** (`@playwright/cli`) | `snapshot`, `find`, `screenshot --full-page`; `playwright-cli install --skills` (`.claude/skills` or `.agents/skills`); no MCP schema cost | A global install or `npx playwright cli` (Playwright ≥ 1.59); token-efficiency claims are the project's own, with no benchmark | https://github.com/microsoft/playwright-cli |
| **Chrome DevTools MCP** | Performance traces, network, console with source maps, screenshots; `--slim`; **ships its own Claude Code plugin** (`/plugin marketplace add ChromeDevTools/chrome-devtools-mcp`) | Chrome only; the full toolset is heavy | https://github.com/ChromeDevTools/chrome-devtools-mcp |
| **Plain Playwright script** (the project's `@playwright/test`, or `npx playwright`) | Deterministic and repeatable; `page.emulateMedia({ colorScheme, reducedMotion })` covers light, dark and reduced motion; works identically in Claude, Codex and CI | Browser download on first use (`npx playwright install chromium`); needs the dev server running |
| **Claude in Chrome / built-in browser** | The user's real browser, no install | Claude-only, interactive; not for automation |
| **Screenshot-only critic subagent** | A fresh context judges **only what renders**, free from the author's bias; Claude reads PNGs natively | Needs screenshots from one of the above; can't verify focus or animation from still images |

**Recommendation:**
- **Do not bundle an MCP server in the plugin.** That loads it for every user and project, costs tokens, and on Codex needs extra installs. Instead, the `verify` skill runs a **ladder**:
  1. If a browser MCP is already connected (Playwright, Chrome DevTools, Claude in Chrome), use it.
  2. Else, if `@playwright/test` or `playwright` is in the project, run the plugin's `capture.mjs`. It resolves `playwright` **from the project** with `createRequire(projectDir)`, the way Hallmark resolves `puppeteer-core`. Capture the routes at 1440×900 and 390×844, in light, dark (through the project's real dark-mode mechanism from the profile: the class or attribute from `darkSelector`, or `prefers-color-scheme`) and `reducedMotion: 'reduce'`, and log console errors.
  3. Else, offer `npx playwright@latest` (asking first, since it downloads a browser) or tell the user how to install Playwright MCP.
- **Deterministic checks before any taste checks:** contrast of the theme token pairs, computed by `@udixio/theme` (already installed) instead of from pixels; a broken-layout check (horizontal overflow at 390 px); console errors; and, if `@axe-core/playwright` is present, an axe run.
- **Critic subagent** `ui-critic` (`agents/ui-critic.md`: `tools: Read, Glob`, `model: sonnet`). It receives the screenshots, the brand brief (DESIGN.md or the theme config) and a rubric, and returns a structured report validated by the script, the way governance validates audit reports. On Codex the same rubric runs as a `references/critique-rubric.md` the main agent applies, since Codex subagent packaging is unverified.
- **Never claim success from HTTP 200 or server output**, which is the maintainer's own rule. The skill states that client-only effects require the browser pass.

---

## 6. Recommended architecture

```
plugins/udixio-ui/                       # rename of udixio-ui-usage (unpublished breaking changes are allowed: memory "Breaking changes libres")
├── .claude-plugin/plugin.json          # + userConfig (per-user prefs), network.hosts ["ui.udixio.fr"]
├── .codex-plugin/plugin.json           # + interface, onboardingSkill: ./skills/setup/SKILL.md
├── hooks/hooks.json                    # shared by both harnesses (Codex exports CLAUDE_PLUGIN_ROOT for compatibility)
│     SessionStart  -> node ${CLAUDE_PLUGIN_ROOT}/scripts/udixio-agent.mjs hook session   (profile, <1 KB, only in Udixio projects)
│     PostToolUse   Edit|Write|apply_patch -> ... hook edit     (fast lint, advisory, additionalContext)
│     Stop          -> ... hook stop        (deep pass + inventory refresh; at most one "block" per session when unverified UI changes remain, configurable)
├── scripts/
│   ├── udixio-agent.mjs                # detect | inventory | lint | docs | hook <event> | capture   (Node ≥ 20, zero deps, always exit 0 in hook mode)
│   ├── capture.mjs                     # Playwright resolved from the project
│   └── *.test.mjs + fixtures/
├── agents/ui-critic.md                 # read-only screenshot critic (Claude)
├── references/
│   ├── {react,angular,svelte}-conventions.md   (kept)
│   ├── doc-index.json                  # generated, CI-checked (section 4, E)
│   └── critique-rubric.md, report-contract.md
└── skills/
    ├── setup/            # detect, fix the wiring, write the AGENTS.md managed block (+ DESIGN.md if adopted), generate the inventory, write .udixio/agent.json
    ├── brand-theme/      # brand -> theme.config (source colour, variant, contrast, custom colours, fonts); docs-first
    ├── build-ui/         # compose screens: inventory -> wrappers -> Udixio components -> tokens; customisation via wrappers (default props / className)
    ├── verify/           # browser ladder + critic
    ├── consume-component/ review-usage/ migrate-to-udixio/   (kept, defects fixed)
```

Further decisions:
- **Project configuration** goes in `.udixio/agent.json` (shared, committed) plus `.udixio/agent.local.json` (gitignored, per developer), on Impeccable's model: `hooks.enabled`, `hooks.quiet`, `lint.ignore`, `verify.routes`, `verify.devCommand`, `componentDirs` overrides. This is cross-harness. Claude's `userConfig` holds only per-user preferences, such as the strictness default.
- **The `AGENTS.md` managed block** (`<!-- BEGIN:udixio-ui --> … <!-- END:udixio-ui -->`), idempotent and written by `setup`, contains: the adapter and version; "read the installed typings first, then `node_modules/@udixio/<pkg>/dist/docs` or `https://ui.udixio.fr/<path>.<fw>.md`"; the pointer to `.udixio/components.md` and to DESIGN.md; and the three non-negotiables (theme tokens only, motion tokens only, verify in the browser). It is the zero-install path for Cursor, Copilot and Gemini users too. If `CLAUDE.md` exists without `AGENTS.md`, add an `@AGENTS.md` import line instead of duplicating.
- **Lint rules** (the deterministic tier; each rule names its doc page): hex, `rgb()` or `oklch()` literals and Tailwind arbitrary colours (`bg-[#…]`) in UI files, when a token exists → `/theme/colors.md`; arbitrary radii and spacings; raw `transition`/`animation` on a Udixio component → motion; numeric `motion.timing`; Angular class used as a tag; an import from a second UI library next to Udixio in the same file; `@source` lines missing for `@udixio/core`. Each rule gets a fixture and a test.
- **Gating:** hooks return immediately (under 50 ms) unless the nearest `package.json` depends on `@udixio/ui-*`. They never write files except the inventory under `.udixio/`.
- **Codex parity:** the same skills; hooks after `/hooks` trust; and `onboardingSkill` runs `setup`. Since Codex plugin hooks are limited to manual desktop installs, the **managed block plus the skill-run lint** must carry the quality on their own.

---

## 7. Measuring it

`claude plugin eval` (https://code.claude.com/docs/en/plugin-evals, Claude Code ≥ 2.1.269): cases under `evals/`, graders (regex, tool called, file created, LLM rubric), three runs per case by default, and a **no-plugin baseline** reported as `WITH`/`W/OUT`/`Δ`. Suggested cases, each **per framework** (React+Vite, Next, Angular, SvelteKit fixtures):
- "Add a settings screen" → graders: no hex literal, only props present in the `.d.ts`, reuses `src/components/AppButton` (inventory hypothesis), the verify skill was invoked.
- "Make it look like <brand brief>" → `theme.config` changed (not CSS overrides), wrappers created with default props/className.
- Triggering: does `build-ui` load without being named? Vercel reports skills going unused in 56 % of runs, so measure our own rate instead of assuming it.

Hallmark keeps a similar comparison harness (`eval/`: briefs, matrix runner, judge, screenshot) that can serve as an example of a visual eval.

---

## 8. Open questions for the maintainer

1. Rename `udixio-ui-usage` to a broader consumer plugin, or keep it and add a dependent design plugin? (`dependencies` works in Claude Code; its Codex support is unverified.)
2. Ship version-matched docs inside the npm packages (option D)? This costs package size, which is an alert, not a constraint.
3. Should hooks be on by default in Claude Code (plugin `hooks.json`) or opt-in through `setup` like Hallmark and Impeccable? The recommendation is on but advisory, silent outside Udixio projects, and off with one config key.
4. Should the `Stop` hook ever block to require browser verification (at most once per session), or only remind?

## Sources

- Claude Code plugin manifest reference: https://code.claude.com/docs/en/plugins-reference
- Claude Code plugin components: https://code.claude.com/docs/en/plugins/components
- Claude Code hooks: https://code.claude.com/docs/en/hooks
- Claude Code skills: https://code.claude.com/docs/en/skills
- Claude Code plugin evals: https://code.claude.com/docs/en/plugin-evals
- Codex hooks: https://learn.chatgpt.com/docs/hooks
- Codex plugins overview: https://learn.chatgpt.com/docs/plugins
- OpenAI plugin build guide (manifest, marketplace): https://developers.openai.com/plugins/build/plugins
- Agent Skills specification: https://agentskills.io/specification
- Impeccable: https://github.com/pbakaus/impeccable (`.claude-plugin/plugin.json`, `.claude/settings.json`, `.codex/hooks.json`, `skill/reference/hooks.md`, `scripts/impeccable`)
- Hallmark: https://github.com/Nutlope/hallmark (`AGENTS.md`, `.claude-plugin/*`, `skills/hallmark/scripts/lint-hook.mjs`, `install-hook.mjs`, `capture.mjs`)
- Playwright MCP: https://github.com/microsoft/playwright-mcp; Playwright CLI: https://github.com/microsoft/playwright-cli
- Chrome DevTools MCP: https://github.com/ChromeDevTools/chrome-devtools-mcp
- Storybook MCP: https://storybook.js.org/docs/ai/mcp/overview
- shadcn MCP: https://ui.shadcn.com/docs/mcp (summary from search results; page not fetched)
- Next.js agents guide: https://nextjs.org/docs/app/guides/ai-agents
- Vercel, "AGENTS.md outperforms skills in our agent evals": https://vercel.com/blog/agents-md-outperforms-skills-in-our-agent-evals (figures from search summaries: 100 % vs 79 %, skill unused in 56 %; **post not fetched directly**)
- DESIGN.md: https://github.com/google-labs-code/design.md (repository metadata only; spec covered by another study)
- Repository: `plugins/udixio-ui-usage/**`, `plugins/udixio-ui-governance/**`, `.claude-plugin/marketplace.json`, `.agents/plugins/marketplace.json`, `apps/doc/src/pages/[...url].md.ts`, `apps/doc/src/data/pages/agents.mdx`, `apps/doc/src/data/pages/get-started/react.mdx`, `apps/doc/public/llms.txt`, `packages/mcp/README.md`, `packages/tailwind/src/vite/index.node.ts`; live HTTP checks of ui.udixio.fr on 2026-12-01.
