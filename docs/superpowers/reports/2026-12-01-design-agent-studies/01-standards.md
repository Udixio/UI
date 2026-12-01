# Study 01: Standards and formats for an agent design workflow

Date: 2026-12-01. Scope: what the redesigned Udixio agent plugin should adopt instead of reinventing. Each claim cites a primary source where one could be fetched. Claims marked **[unverified]** come only from secondary sources or could not be checked.

## TL;DR recommendations

| Concern | Adopt | Status (2026-12-01) | Role in Udixio |
|---|---|---|---|
| Brand / visual identity for agents | **DESIGN.md** (Google Labs) | alpha, very active, large adoption | The consumer-project file the plugin *writes and reads*. Udixio's theme config is generated from it, or reconciled with it. |
| Token interchange | **DTCG 2025.10** (W3C Community Group) | stable Community Group report | Export/import format for @udixio/theme (to Figma, Style Dictionary, Penpot). DESIGN.md already exports to DTCG. |
| Agent instructions | **Agent Skills (SKILL.md)** + **AGENTS.md** | both de-facto standards, AAIF / open spec | Skills hold procedures. A short AGENTS.md block with a compressed docs index is always in context. |
| Packaging | **Claude Code plugin** + **Agent Plugins 1.0** root \`plugin.json\` (+ Codex overlay) | Agent Plugins 1.0 published Aug 2026; Claude Code still uses its own manifest | One \`skills/\` tree, several thin manifests. |
| Docs for agents | **llms.txt** + per-page \`.md\` mirrors (already built) | llms.txt: proposal, widely published, little evidence that crawlers read it | Plugin skills fetch the \`.md\` mirrors directly. llms.txt is the index. |
| Component discovery | **A generated component manifest** (JSON + markdown). Keep the current \`/components.md\` catalog and the per-component \`api.md\`. Adapt the shape of the Storybook / Custom Elements Manifest. | no cross-framework standard exists | Index of the *library's* components and of the *consumer's* wrapper components. |

The details and evidence follow.

---

## 1. DESIGN.md (Google Labs) and the "Claude Design" question

### What it is
- Repo: https://github.com/google-labs-code/design.md. Description: "A format specification for describing a visual identity to coding agents." Apache-2.0. Created 2026-04-10. **29,250 stars, 2,365 forks, 50 open issues, last push 2026-11-18** (GitHub API, fetched 2026-12-01).
- Spec: https://github.com/google-labs-code/design.md/blob/main/docs/spec.md. Its header says \`version: alpha\`. README "Status": "The DESIGN.md format is at version \`alpha\`. The spec, token schema, and CLI are under active development. Expect changes."
- Origin: Google Stitch. Stitch can import and export DESIGN.md (Settings → Design System) **[unverified, secondary: e.g. https://designmd.app/guides/google-stitch]**.
- Releases: 0.1.0/0.1.1 (2026-04-21), 0.2.0 (2026-05-26), 0.3.0 (2026-06-15), **0.4.0 (2026-07-27), the latest on npm** (\`@google/design.md\`). Recent commits (Nov 17-18, 2026), not yet released: grouped tokens across categories (#179), formal external \`@\`-references (#180), a **Motion & Micro-interaction section and motion tokens** (#182), and a **Voice & Content Strategy** section (#183).

### Format
- One markdown file. Tokens sit in YAML front matter and/or in interleaved \`\`\`yaml blocks, which are merged into one tree. A top-level key appears at most once. The prose holds the rationale. "The tokens are the normative values; the prose provides context."
- Token schema: \`version, name, description, omitted, colors, typography, rounded, spacing, motion, components\`. Groups may nest (they flatten to dot paths). References use \`{colors.primary}\`, the DTCG reference syntax.
- Types: Color (any CSS color, including \`oklch()\`; converted to sRGB for contrast checks), Dimension (\`px|em|rem\`), Duration (\`ms\`), Typography (\`fontFamily, fontSize, fontWeight, lineHeight, letterSpacing, fontFeature, fontVariation\`), Motion (\`duration, delay, timingFunction\`).
- Section order: Overview (alias "Brand & Style") → Colors → Typography → Layout → Elevation & Depth → Shapes → Motion & Micro-interaction → Voice & Content Strategy → Components → Do's and Don'ts.
- Component tokens: \`components.<name>.{backgroundColor,textColor,typography,rounded,padding,size,height,width}\`. Variants are separate entries (\`button-primary-hover\`). Prose may point to implementation files with \`@components/button.html\`-style references.
- Unknown sections and unknown token names are preserved or accepted. This leaves room for Udixio-specific extensions.

### CLI (\`npx @google/design.md\`)
- \`lint\`: 11 rules with JSON findings. They include \`broken-ref\`, \`contrast-ratio\` (WCAG AA on component bg/text pairs), \`missing-primary\`, \`orphaned-tokens\`, \`section-order\`, \`unknown-key\` and \`token-like-ignored\`. Exit code 1 on errors. Also a library API: \`import { lint } from '@google/design.md/linter'\`.
- \`diff\`: token-level and findings regression between two versions.
- \`export --format json-tailwind | css-tailwind | dtcg\`: \`css-tailwind\` emits a Tailwind v4 \`@theme {}\` block (\`--color-*\`, \`--font-*\`, \`--text-*\`, \`--radius-*\`, \`--spacing-*\`). \`dtcg\` emits DTCG tokens.json.
- \`spec [--rules] [--rules-only --format json]\`: prints the spec so it can be injected into an agent prompt.

### Who supports it
- Producers and consumers: Google Stitch, natively **[unverified, secondary]**. Coding agents (Claude Code, Cursor, Codex, Copilot) have **no native loader**. Users reference the file from CLAUDE.md or AGENTS.md (\`@DESIGN.md\`) **[secondary, consistent across sources]**.
- Ecosystem: VoltAgent/awesome-design-md (DESIGN.md files describing 60-80+ brands; brand-inspired, not official) https://github.com/voltagent/awesome-design-md; getdesign.md; Figma community plugins that export variables to DESIGN.md (e.g. https://www.figma.com/community/plugin/1664289937696642660). There is no native Figma support **[secondary]**.
- Claude Design accepts a DESIGN.md upload when creating a design system **[unverified, secondary: https://www.theonepersonstack.com/blog/how-to-use-google-design-md]**. No Anthropic page mentions DESIGN.md.

### Did "Claude Design" close?
**Verified: no, only its standalone site closes.** The primary source is Anthropic's help center, https://support.claude.com/en/articles/17440474-move-from-standalone-claude-design-to-claude: "The standalone Claude Design site (claude.ai/design) will close on December 14, 2026." Claude Design continues *inside Claude*: designs, design systems and decks are created as Artifacts. Projects must be moved before then. Chats and comments are not carried over. Links published as artifacts keep working. Claude Design launched from Anthropic Labs on 2026-04-17 and has worked inside Claude conversations since 2026-09-16 **[secondary]**.

**What this means for DESIGN.md:** nothing negative. DESIGN.md is a Google Labs format and does not depend on Claude Design. The help article does not mention any design-system file format. Claude Design was at most one *consumer* (by upload). DESIGN.md's momentum comes from Stitch and coding agents, and the repo was still shipping spec features two weeks ago. Risk: the spec is **alpha** and its schema has changed in 0.x releases. Pin the CLI version and run \`lint\` in CI.

### Fit for Udixio
- DESIGN.md is the right **brand-intent artifact in the consumer project**. It carries the "why" (personality, do's and don'ts, voice), which Udixio's theme API cannot express.
- Mismatch: DESIGN.md describes *final* colors. @udixio/theme *derives* M3 roles from a source color, a variant and a contrast level. The plugin should therefore (a) read DESIGN.md \`colors.primary/secondary/tertiary\` (and custom colors) as theme inputs, (b) map \`typography\` to FontPlugin families and the type scale, and \`rounded\`/\`spacing\`/\`motion\` to the Tailwind and motion tokens, and (c) optionally regenerate a DESIGN.md *from* the resolved Udixio theme so that both stay in sync. Use \`lint\` after each round trip, and \`diff\` to catch regressions.
- \`components:\` entries map onto Udixio **wrapper components** (default props and classNames). \`@\`-references can point at the wrapper source files.

---

## 2. W3C DTCG Design Tokens format

- **Stable:** "Design Tokens specification reaches first stable version", 2025.10, published **2025-10-28** (https://www.w3.org/community/design-tokens/2025/10/28/design-tokens-specification-reaches-first-stable-version/; reports list at https://www.designtokens.org/technical-reports/). It is a **Final Community Group Report, not a W3C Recommendation** **[status nuance from secondary sources; consistent]**. Modules: Format, Color (Display P3, OKLCH, CSS Color 4 spaces), and a **Resolver** module for sets and modifiers (themes/modes: light/dark, brand, contrast) at https://www.designtokens.org/tr/drafts/resolver/ (its exact stability **[unverified]**).
- Notable 2025.10 change: dimensions are objects \`{value, unit}\` rather than strings **[secondary]**.
- Tool support:
  - **Style Dictionary**: latest 5.8.0 (npm, 2026-11-03). The official page https://styledictionary.com/info/dtcg/ states that "2025.10 does not have full support yet". It is incremental: v5.x added the 2025.10 dimension object, structured color and duration (v5.7.0 release notes).
  - **Tokens Studio**: a DTCG format option exists (https://docs.tokens.studio/manage-settings/token-format). Its default and 2025.10 conformance are **[unverified]**. It is listed as a reference implementation in the W3C announcement, together with Style Dictionary and Terrazzo.
  - **Figma**: named in the W3C announcement as supporting. Native import/export of variable modes as DTCG JSON **[unverified, secondary: Supernova, Nov 2026]**. Plugins (TokensBrücke and others) fill the gaps.
  - **Penpot**: tokens follow DTCG (https://help.penpot.app/user-guide/design-tokens/). A 2025.10 import landed through the tokenscript package (PR penpot/penpot#12481). Export fidelity is disputed **[secondary]**.
  - **DESIGN.md**: \`export --format dtcg\`.
- **Fit:** DTCG is the **interchange** format, not the agent-facing one. Recommend that @udixio/theme gains a DTCG export (and possibly an import): resolved M3 roles per mode, the type scale, shape, and motion durations and easings (DTCG has \`duration\` and \`cubicBezier\` types; springs have no DTCG type and go in \`$extensions\`). Use the Resolver module for light/dark and contrast levels. This gives designers (Figma, Penpot) and Style Dictionary pipelines a bridge. The plugin itself can stay on DESIGN.md plus the Udixio theme API.

---

## 3. Agent Skills, AGENTS.md and cross-harness plugin formats

### Agent Skills (SKILL.md)
- Spec: https://agentskills.io/specification. A folder holds \`SKILL.md\`, which has YAML front matter (\`name\` ≤64 chars and the same as the directory name, \`description\` ≤1024 chars, plus optional \`license\`, \`compatibility\` ≤500, \`metadata\`, \`allowed-tools\` [experimental]) and a body. Optional \`scripts/\`, \`references/\`, \`assets/\`. Loading is progressive (discovery → activation → resources). Originated by Anthropic and published as an open standard (Dec 2025 **[secondary date]**). Repo https://github.com/agentskills/agentskills: 27.8k stars, last push 2026-11-04.
- Clients: Claude Code ("follows the Agent Skills open standard… extends the standard with invocation control, subagent execution, and dynamic context injection" — https://code.claude.com/docs/en/skills), Codex, Cursor (also reads \`.claude/skills\` and \`.codex/skills\` **[secondary]**), GitHub Copilot (\`.github/skills\`, \`.claude/skills\`, \`.agents/skills\` — https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-skills), and Gemini CLI (skills bundled in extensions — https://geminicli.com/docs/extensions/writing-extensions/).
- **Portability rule:** use only spec front-matter fields in shared skills. Claude-only fields (\`context: fork\`, \`paths\`, \`model\`, \`!\`cmd\`\` injection) break uploads to claude.ai and the API ("packaging or upload fails with a hard error").

### AGENTS.md
- https://agents.md: stewarded by the **Agentic AI Foundation (Linux Foundation)** since Dec 2025 (https://openai.com/index/agentic-ai-foundation/). "Used by over 60k open-source projects." Read by Codex, Cursor, Copilot, Gemini CLI, Jules, Zed, Warp, Junie, Windsurf and others. The nearest file wins in monorepos.
- Claude Code: reads AGENTS.md *in place of* CLAUDE.md (https://code.claude.com/docs/en/memory). According to a compatibility matrix it is used only as a fallback when no CLAUDE.md exists **[secondary: https://codylindley.github.io/ai-harness-engineering-compatibility-matrix/]**. Recommendation: put the block in AGENTS.md and add \`@AGENTS.md\` to CLAUDE.md.

### Evidence: passive context vs. skills
- Vercel, "AGENTS.md outperforms skills in our agent evals" (2026-01-27, https://vercel.com/blog/agents-md-outperforms-skills-in-our-agent-evals). On Next.js 16 APIs outside the training data: baseline 53%, skill (default) 53%, skill with explicit instructions 79%, **8 KB compressed docs index in AGENTS.md 100%**. In 56% of cases the skill was never invoked. Caveats: vendor-run, small suite, model and sample size not disclosed.
- **Implication for Udixio:** do not rely on skill auto-triggering alone. The plugin's setup step should write a **short, compressed Udixio block into the consumer's AGENTS.md**: installed framework, theme file location, DESIGN.md location, wrapper-components location, the docs \`.md\` URL pattern, and "prefer retrieval over memory". Skills stay for explicit workflows ("set up brand", "create screen", "review UI").

### Plugin packaging across harnesses
| Harness | Manifest | Notes |
|---|---|---|
| Claude Code | \`.claude-plugin/plugin.json\` (optional) + \`skills/\`, \`agents/\`, \`commands/\`, \`hooks/\`, \`.mcp.json\` | https://code.claude.com/docs/en/plugins-reference. Marketplace at \`.claude-plugin/marketplace.json\`. Does not read the root Agent Plugins manifest **[secondary matrix]**. |
| Codex | root \`plugin.json\` (Agent Plugins schema, \`extensions.com.openai\`). \`.codex-plugin/plugin.json\` is a compatibility fallback. | https://developers.openai.com/codex/plugins/build. Marketplace at \`.agents/plugins/marketplace.json\`. Also reads \`.claude-plugin/marketplace.json\` as legacy and sets \`CLAUDE_PLUGIN_ROOT\` for hooks. |
| Agent Plugins 1.0 | root \`plugin.json\` (\`$schema\`, \`name\`, …), \`skills/\`, \`mcp.json\`, reverse-domain extension dirs | https://agent-plugins.org/specification. v1 covers only skills and MCP. Announced around Aug 2026 by Vercel, OpenAI, GitHub, Microsoft, Cursor and AWS **[secondary]**. Anthropic is not listed. |
| Cursor | \`.cursor-plugin/plugin.json\`. Marketplace since Feb 2026 (Cursor 2.5). | **[secondary]**. Root Agent Plugins manifest supported **[secondary matrix]**. |
| Copilot (VS Code, CLI) | Agent Plugins root manifest. \`.claude-plugin\` as fallback. | https://code.visualstudio.com/docs/agents/reference/agent-plugin-reference |
| Gemini CLI | \`gemini-extension.json\` + bundled \`skills/\` | https://geminicli.com/docs/extensions/writing-extensions/ |

**Recommendation:** keep one \`plugins/udixio-ui-usage/skills/\` tree (portable SKILL.md only). Ship thin manifests: \`.claude-plugin/plugin.json\` (exists), a root \`plugin.json\` with the Agent Plugins schema (covers Codex, Cursor and Copilot), the existing \`.codex-plugin/plugin.json\` (fallback), and optionally \`gemini-extension.json\`. Claude-specific features (hooks, subagents) go only in the Claude layer. The core value must not depend on them. Validate with \`claude plugin validate\`.

---

## 4. llms.txt, markdown mirrors, Context7

- **llms.txt** (https://llmstxt.org): an H1, a blockquote summary, and H2 link lists. It may also sit at a sub-path. The page also defines the **\`.md\` mirror convention** (\`page.md\`) and discovery through \`<link rel="alternate" type="text/markdown">\` / HTTP \`Link:\` headers. \`llms-full.txt\` is a convention that projects add on their own (Svelte publishes \`llms.txt\`, \`llms-full.txt\`, \`-medium\` and \`-small\`: https://svelte.dev/docs/llms). It is not part of the llmstxt.org text that was fetched.
- Evidence: many sites publish one, but crawlers rarely fetch it. Ahrefs reports 97% of llms.txt files got zero requests in May 2026 **[secondary: https://ppc.land/llms-txt-adoption-rises-8-8x-but-97-of-files-get-zero-ai-requests/]**. Value comes when an *agent is pointed at it* (by a plugin, skill or AGENTS.md), not from crawling. Anthropic, Claude Code docs, agentskills.io and Context7 all serve one.
- **Udixio state (checked 2026-12-01):**
  - The \`.md\` mirrors work live: \`/components.md\`, \`/components/button.react.md\`, \`/components/button.svelte.md\` and \`/theme/introduction.md\` all return 200 \`text/markdown\`.
  - **\`https://ui.udixio.fr/llms.txt\` and \`/llms-full.txt\` return 404 live.** The file exists in the repo (\`apps/doc/public/llms.txt\`, last changed 1b6b4d0a on 2026-11-28, on \`feat/anime\` only) but is not deployed. It currently lists only Motion pages and no components, theme or tailwind pages.
  - The live \`/agents.md\` still says the plugin covers "React and Angular". The plugin manifest (v0.2.1) already includes Svelte. The page is stale (\`apps/doc/src/data/pages/agents.mdx\`).
  - Recommendation: a generated \`llms.txt\` covering every section (components catalog, theme, tailwind, motion, agents). Add an \`llms-full.txt\` per framework only if size allows (or \`/components.react.md\`-style aggregates). Add \`<link rel="alternate" type="text/markdown">\` to each HTML page.
- **Context7** (https://context7.com/docs): indexes public repos by library ID. Owners can claim a library and use \`context7.json\` to include or exclude folders (https://context7.com/docs/adding-libraries). Access through MCP, the \`ctx7\` CLI or REST. Whether it ingests llms.txt is not stated **[unverified]**. Low-cost complement: claim \`/udixio/ui\` and scope it to \`apps/doc\` content so agents without the plugin still get current docs. It is not a substitute for the version-exact TSDoc the plugin already reads from \`node_modules\`.
- Precedent from the frameworks: Angular CLI MCP (\`get_best_practices\`, \`find_examples\`, \`search_documentation\`; https://angular.dev/ai/mcp) and the Svelte MCP (https://svelte.dev/docs/ai/mcp, docs plus a static-analysis "autofixer") both recommend adding an AGENTS.md prompt so the server is used. The plugin should *point to* these framework servers for framework idioms and not duplicate them.

---

## 5. How agents discover reusable components without reading all the code

### Survey
| Mechanism | Scope / frameworks | Status | Notes |
|---|---|---|---|
| **shadcn registry** (\`registry.json\`, \`components.json\`, built-in MCP) | React (official). Svelte and Vue through shadcn-svelte and shadcn-vue registries. No Angular equivalent (Spartan has no registry index **[secondary]**). | Stable, widely used | https://ui.shadcn.com/docs/registry/mcp, https://ui.shadcn.com/docs/registry/registry-json. Distributes *source* to copy, which suits copy-in kits more than npm libraries. Its value here is the **index shape** (name, title, description, dependencies, \`registryDependencies\`) and the advice to authors: "write concise, clear descriptions… use \`registryDependencies\` to show relationships". |
| **Custom Elements Manifest** (\`custom-elements.json\`) | Web components | Schema 2.1.0 (2024-05). Analyzer 0.11.0 (2025-11). | https://github.com/webcomponents/custom-elements-manifest. MCP servers exist (\`cem mcp\`: https://github.com/bennypowers/cem). Does not fit React, Angular or Svelte components. |
| **Storybook components manifest + MCP** (\`@storybook/addon-mcp\` 10.6.10, 2026-12-01) | Docs toolset: all React frameworks, \`@storybook/angular-vite\`, \`vue3-vite\`. **Not Svelte, not Angular webpack.** | **Preview**. Manifest off by default. | https://storybook.js.org/docs/ai/mcp/overview. Tools \`docs-list\`, \`docs-show\`, \`stories-*\`, \`test-run\`. Vendor benchmark (Reshaped library): **+12.8% component reuse, 2.76× faster, -27% tokens** vs. baseline (https://storybook.js.org/blog/storybook-mcp-for-react/, methodology not disclosed). The RFC finding (https://github.com/storybookjs/ds-mcp-experiment-reshaped/discussions/1): "a bare list of components with short descriptions improves output; richer details (props, examples, composition) improve it further; flattened TS types improved prop usage." Users report empty descriptions and missing components in the manifest **[secondary]**. |
| **Figma Code Connect** | React, Web Components, SwiftUI, Compose. Angular and Vue through HTML templates. | Stable. Paid plans (Org/Enterprise, or Professional with limits). | https://help.figma.com/hc/en-us/articles/42495296821911-Code-Connect-and-MCP. Figma MCP wraps connected components in \`<CodeConnectSnippet>\` with imports, usage and custom instructions. Only relevant to teams whose source of truth is Figma. Optional integration, not a base layer. |
| **react-docgen-typescript** | React | 2.4.0, last published 2025-06 | Prop extraction, used by Storybook. |
| **Compodoc** | Angular | 2.0.0 (2026-06). Signal \`input()\` support claimed. JSON export (\`-e json\`). | https://www.npmjs.com/package/@compodoc/compodoc. Signal typing issues reported (#1576). |
| **sveld** | Svelte 3/4/5 including runes | 0.41.1 (2026-11-25) | https://github.com/carbon-design-system/sveld. Emits JSON, Markdown and \`.d.ts\`. |
| **Udixio today** | React, Angular, Svelte | Live | TSDoc-derived API data powers \`/components/<c>/api.<fw>.md\` and the catalog \`/components.md\` (slug, category, status, frameworks). The plugin already resolves the installed API from the shipped \`.d.ts\` TSDoc. |

**No cross-framework "components manifest for agents" standard exists.** Storybook's manifest is the closest de-facto format, but it is in preview, does not cover Svelte, and requires consumers to run Storybook.

### Does an index beat grep?
Evidence is thin and comes from vendors. Storybook reports +12.8% reuse. The Storybook RFC reports qualitative gains from a component list with descriptions. Vercel's eval favors a *compressed always-on index* over on-demand retrieval. No independent controlled study was found **[gap]**. The mechanism is plausible and consistent across sources: agents tend to re-invent components they don't know exist ("Agents often ignore a team's design system and generate their own components", Storybook RFC). Grep finds code only when the agent already suspects the code exists. A list of names and descriptions in context removes that decision. Detailed props can stay on demand.

### Recommendation for Udixio and its consumers
1. **Library side (Udixio):** keep generating, from the same TSDoc pipeline, a **machine-readable manifest** per framework, e.g. \`/components.json\` (and the existing \`/components.md\`). Per component: name, slug, one-line description, category, status, frameworks, import path or selector, props/inputs/outputs with flattened types and defaults, \`@a11y\`/\`@limitations\`, related components, and URLs of the \`.md\` mirrors. Model the field names on Storybook's manifest and shadcn's registry item, so that a future Storybook or shadcn bridge is a mapping rather than a redesign. Do not adopt Storybook as a dependency for consumers.
2. **Consumer side (the wrapper components the plugin creates):** the plugin maintains a **small generated index file** in the consumer repo, e.g. \`.udixio/components.md\` or a \`## Components\` section with \`@\`-references in DESIGN.md. It lists each brand wrapper: name, path, wrapped Udixio component, preset defaults or classNames, and when to use it. Generate it per framework with the existing docgen tools (react-docgen-typescript, Compodoc JSON, sveld) **or** by having the agent update the index when it creates a wrapper. The second option needs no tooling and fits the "agent writes the wrapper" workflow. Refer to the index from AGENTS.md so it is always in context. Keep it compressed (names plus a single line each). The agent reads the source of a wrapper only when it uses it.
3. Expose the library manifest through the plugin (skill fetches the \`.md\`/JSON). An MCP server is not needed: \`@udixio/mcp\` is already deprecated for staleness, and the fetch-the-live-docs approach avoids that.

---

## Proposed layering for the redesigned plugin (synthesis)

1. **Consumer repo artifacts the plugin creates or maintains:** \`DESIGN.md\` (brand intent, Google spec, linted) → Udixio theme config (source color, variant, contrast, custom colors, fonts) derived from it → \`.udixio/components.md\` wrapper index → a compressed Udixio block in \`AGENTS.md\` (imported by CLAUDE.md).
2. **Plugin:** portable SKILL.md skills (\`setup-brand\`/\`design-md\`, \`create-wrapper\`, \`build-screen\`, existing \`consume-component\`/\`review-usage\`/\`migrate-to-udixio\`), with multi-manifest packaging. Each skill fetches live \`.md\` docs rather than embedding them. The doc site stays the single source of truth. When a skill needs something the docs lack, fix the docs first (matches the maintainer's instruction).
3. **Library/docs:** a deployed and complete \`llms.txt\`, a \`components.json\` manifest, a DTCG export from @udixio/theme, an updated \`/agents\` page (Svelte, DESIGN.md workflow), and optionally a Context7 claim.

## Gaps and items to verify
- DESIGN.md: the Stitch import/export UI and the Claude Design upload support come from secondary sources. The schema is alpha: \`motion\` and \`components\` changed recently and are unreleased after 0.4.0.
- The DTCG Resolver module's stability, and Figma's native DTCG export, were not confirmed from a primary source.
- Agent Plugins 1.0: client support and the absence of Claude Code come from secondary sources.
- No independent evals of component manifests. Consider a small internal eval (same brief with and without the index) before investing in tooling.
