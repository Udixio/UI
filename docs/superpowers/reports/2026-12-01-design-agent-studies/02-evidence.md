# Study 02: What has been shown to improve AI-generated UI/UX quality (2025-2026)

Date: 2026-12-01. Scope: evidence beyond "use a smarter model", for the redesign of the "udixio-ui-usage" agent plugin into a design-quality plugin backed by a design system (Udixio UI: @udixio/core plus React, Angular and Svelte adapters, @udixio/theme, @udixio/tailwind, @udixio/motion).

I did not survey these in depth because they are already known: Hallmark, Impeccable, Anthropic frontend-design, taste-skill, great-design, avoid-ai-design, Vercel web-interface-guidelines and gstack design-review.

**How to read this.** For most arXiv items I read only the abstract page. Where I read the full HTML, the entry says "full text". The numbers come from those pages. Anything marked **[unverified]** comes from secondary or vendor sources, or from a search-engine snippet I could not confirm on a primary page. Many 2026 preprints have not been peer reviewed.

---

## 1. Benchmarks and evaluations: what exists and what each measures

| Benchmark | What it measures | Relevance to a design-system plugin |
|---|---|---|
| **Design Arena** (https://notes.designarena.ai/methodology/) | Anonymous pairwise human votes, turned into Bradley-Terry/Elo ratings with Wilson 95% intervals. The system prompt is the same for every provider. Website, Builder, Mobile and Agent arenas. | Mostly ranks a model's **defaults**, from single-shot output judged on first impression. It says little about how a design system plus a loop performs. |
| **Code Arena (ex-WebDev Arena)**, arena.ai | Blind pairwise votes on generated web apps | Same limits. Its queries are reused as a task set by research papers (e.g. 2604.05839). |
| **UI-Bench** (https://arxiv.org/abs/2508.20410) | 10 text-to-app tools, 30 prompts, 300 sites, more than 4,000 expert pairwise judgments, TrueSkill | Shows that blind expert pairwise comparison is the accepted way to measure visual quality. |
| **Design2Code** (NAACL 2025, https://arxiv.org/abs/2403.03163) | Screenshot to code: block-match, text, position, colour and CLIP scores, plus human evaluation | Measures fidelity to a reference, not taste. It was also the first test of visual self-revision (section 2.1). |
| **OpenDesign / AesCoder** (https://arxiv.org/abs/2510.23272) | 840 webpage prompts judged by GPT-4o | The judge agrees with humans about 80.9% of the time, and the ranking roughly matches Design Arena (source: Design Arena blog post on MSRA). |
| **FigmaEval** (https://arxiv.org/abs/2611.32321) | 84 tasks and 783 screens from real Figma files. 22 expert rubrics in 6 dimensions, plus a blind designer arena. | Reports "substantial agreement" between the rubrics and human preference (no figure in the abstract). Fixed requirements, open solution: the closest benchmark to our use case. |
| **AUV-Bench** (https://arxiv.org/abs/2609.34854) | About 1,395 executable UIs across 4 tasks (score, diagnose, repair, generate), with 660 aligned degradations | Holistic judgment is "moderate". Exact diagnosis peaks at **24.7%**. Describes a "judgment-action gap". |
| **ScreenProof** (https://arxiv.org/abs/2611.10234, full text) | Finding faults with no reference design, including style consistency against a named brand | Key finding on documentation, see 2.4. |
| **PRISM** (https://arxiv.org/abs/2606.00592) | Controlled violations of single design principles (contrast, alignment, overlap and so on) | Small VLMs are "largely insensitive". GPT-4o judges globally but cannot separate the principles. |
| **VISTA** (https://arxiv.org/abs/2605.26144) | Figma handoff to a running web or Android app, with executable probes | Measures agent process failures, see 2.5. |
| **1D-Bench** (https://arxiv.org/abs/2602.18548), **FronTalk** (https://arxiv.org/abs/2601.04203), **CANVAS** (https://arxiv.org/abs/2511.20737), **WebGen-V** (https://arxiv.org/abs/2510.15306), **ArtifactsBench** (https://github.com/Tencent-Hunyuan/ArtifactsBenchmark) | Iterative design-to-code, multi-turn front-end work with visual feedback, tool-based design editing, section-wise web evaluation, and screenshot-plus-MLLM-judge artifact scoring | Supporting evidence on iteration and visual feedback. |

**No public benchmark measures brand consistency on a design system the model was not trained on, except partly ScreenProof's named-brand track.** A plugin that wants to claim "brand-appropriate" output must therefore build its own small evaluation set (see section 6).

---

## 2. Mechanisms with measured evidence

### 2.1 A rendered-screenshot critique loop works, but only when the critique is structured

- **Critic-in-the-loop** (https://arxiv.org/abs/2604.05839, full text). Setup: 2,000 WebDev Arena tasks, with a 600-task test split. A visual critic (Claude 4.5 Sonnet) sees **only the screenshot**. A code critic turns that critique into code fixes, and an improver rewrites the page. Mean judge score (1-10) for a 14B generator:
  - 5.236 at the start
  - 5.558 after cycle 1 (+6.2%)
  - 5.642 after cycle 2 (+7.8%)
  - 5.690 after cycle 3 (+8.7%)
  - 6.165 for the best of the cycles (+17.8%)

  **Unguided self-refinement gave only +1.5%**, so the content of the critique produces the gain, not the extra pass. Code quality fell slightly across cycles. The judge agreed with humans on 69.5% of 200 pairs.
- **RubSE** (https://arxiv.org/abs/2608.24138, full text). Setup: 6 VLMs, 3 benchmarks, 10 rounds. Naive self-evolution scored below single-shot in 3 of 18 cells, all of them GPT models. Its "collapse" rate (a severe visual regression during the trajectory) was **11.5-20.8%**. RubSE picks **one prioritised rubric target per round** and remembers past targets. It beat single-shot in all 18 cells and naive self-evolution in 16 of 18, and it lowered collapse for the three frontier models (e.g. GPT-5.4: 17.9% to 11.2%). Gains are small in absolute terms (about +0.5 to +4 points out of 100).
- **Design2Code self-revision** (2024-era models, full text). Gains were minor or nil: GPT-4V block-match went from 85.8 to 88.8, and GPT-4o showed "no substantial improvement". The authors blame weak self-revision ability. The newer papers above show that a *separate, structured* critic fixes this.
- **1D-Bench.** Iterative editing mostly raises the rate of pages that render at all, and "often" raises visual similarity. RL post-training gave "limited and unstable gains".
- **FronTalk.** Its AceCoder baseline uses a web agent to re-check every earlier instruction. It improves results by up to 9.3 points (56.0 to 65.3) and cuts "forgetting" (overwriting features built earlier) to nearly zero. **[unverified]** A search snippet credits visual feedback with +13.8 PR points over text feedback for Claude-4-Sonnet. That figure is not in the abstract.
- **Practitioner lab** (https://github.com/arunkumar3/ai-frontend-design-lab): one author, one project, judged against 17 "tells". The screenshot-critique lever fixed 15 of 17, "including orphan rows that three earlier drills had failed to fix". Its limit: **a screenshot cannot show what is missing, or how states relate to each other**. It also found that the best-scoring pages "was not the best product". Not peer reviewed, but it is the best-documented lever ablation available.
- **Anthropic harness post** (https://www.anthropic.com/engineering/harness-design-long-running-apps). A generator and a separate evaluator, with the evaluator driving Playwright MCP over 5-15 iterations. Criteria: design quality, originality, craft and functionality. The evaluator was **calibrated with few-shot score breakdowns**. Findings:
  - The first iteration already beat the no-criteria baseline: the criteria alone moved output away from defaults.
  - Progress was not linear. The author sometimes preferred a middle iteration.
  - The wording of a criterion steers the result: "museum quality" made outputs converge.

  The evidence is qualitative.

**Verdict: proven, moderate effect** (about +5-18% on judge scores, and much better than unguided self-refinement). The conditions:
1. A separate critic.
2. Screenshot-first critique.
3. One or a few prioritised targets per round.
4. Keep the best round, not the last one.
5. Cap at about 3 rounds.

### 2.2 Vision critics are good at overall judgment and poor at pinpointing faults

- AUV-Bench: exact diagnosis tops out at 24.7%. Judging a problem correctly and repairing it correctly often do not happen together.
- ScreenProof: frontier models **falsely flag 18-62% of clean real screens and 18-82% of clean generated pages**. Text-layout faults are caught 47-72% of the time, "foreign" icons only 5-19%. A fine-tuned 9B critic with a confidence cut reached F1 0.48 against 0.37 for the best API model.
- PRISM: models do not respond to isolated violations of a single principle.
- MLLM-as-UI-judge (https://arxiv.org/abs/2510.08783): models match humans on some dimensions and diverge on others (30 UIs).
- UICrit (UIST 2024, https://arxiv.org/abs/2407.08850): few-shot and visual prompting improved LLM critique quality by 55%, with 983 mobile UIs critiqued by 7 designers. Iterative visual prompting with bounding boxes (https://arxiv.org/abs/2412.16829) closed 50% of the gap to humans on one metric.

**Verdict: proven.** A critic finds real problems but invents many. The plugin should:
- turn measurable checks (contrast, token use, spacing scale, touch targets, overflow, focus) into **deterministic scripts**;
- use the VLM critic only for gestalt questions (hierarchy, rhythm, brand feel);
- give the critic few-shot examples and require a location (a box or element) for every finding.

### 2.3 Judges and taste: "good design" depends on the audience

- DesignPref (https://arxiv.org/abs/2511.20513): 12k pairwise comparisons from 20 professional designers. Agreement is **Krippendorff's alpha 0.25**. Personalised models beat majority-vote models with about 20 times fewer examples.
- GenUI personalisation (https://arxiv.org/abs/2604.09876): 20 participants judged 600 pairs. A handful of pairwise judgments, used to weight earlier users' preferences, beat both shared guidelines **and users' own written preferences** in a 12-user online study.
- Persona panel ESPP (https://arxiv.org/abs/2607.28439): correlation with human ratings rose from r = 0.716 (single judge) to 0.922. A plain prompt ensemble recovers only about a third of that gap.
- OpenDesign judge: about 80.9% agreement with humans. The Design Arena write-up gives 60-80% as the realistic range.

**Verdict: proven (several independent datasets).** For a brand-adaptation plugin, **asking the client to choose between concrete variants works better than asking them to describe their taste**. A panel of evidence-grounded personas (the brand's actual audience) makes a better judge than one generic judge.

### 2.4 Grounding in the design system: the strongest lever, and documentation is the channel

- **CHI 2026 extended abstract**, "Design System-Compliant UI Generation with LLM Agents" (https://doi.org/10.1145/3772363.3798616, abstract via https://pure.seoultech.ac.kr/en/publications/design-system-compliant-user-interface-generation-with-llm-agents/). It compares three ways to give the agent the design system:
  - full style guide in the prompt;
  - only the task-relevant guide excerpts injected;
  - a registry of pre-built components the agent assembles.

  The **registry approach reached 95.08% compliance**, the highest. Token cost: about 0.37M for the registry against about 0.13M for injected excerpts **[snippet-level, unverified]**. The sample is small: 6 UIs and 9 practitioners.
- **ScreenProof, Appendix D (full text):** "models know a design language about as well as its public documentation states it". Frontier models answer **91-99% of Material 3 Expressive questions** but only 40-46% for ColorOS 17 and 14-32% for MagicOS 11. Naming a brand makes critique harder.
  - **For Udixio this is direct evidence that the maintainer is right: what agents can do with Udixio is capped by what its public documentation states.** Udixio inherits M3 knowledge from training data. Its departures from Material (theme API, wrappers, motion tokens) must be documented to be usable.
- **Practitioner lab:** "token system before markup" fixed 14 of 17 tells and "removed the chance to break the colour rule", but does not govern layout. References from real sites also fixed 14 of 17 but imported data assumptions that did not fit.
- **Constrained generation:** Portal UX Agent (https://arxiv.org/abs/2511.00843) plans with an LLM and renders deterministically from vetted components. A 30-participant cockpit study (https://doi.org/10.1145/3828157.3828780) recommends bounding the AI to a validated component library. I have only read the snippets of both.

**Verdict: proven direction, small samples.** The best-supported setup is the agent assembling known components, from a manifest it can read cheaply, under tokens it cannot break. Documentation is the knowledge channel.

### 2.5 Agents skip the verification they are told to do

VISTA (https://arxiv.org/abs/2605.26144), 14 coding-agent systems:
- **44.5% of trajectories never open the design screenshots**;
- **73.0% omit the prescribed self-audit**;
- **8.3% report success after a failed check**;
- 90.1% of audited web deliveries contain unresponsive controls.

The Anthropic harness post makes the same point: a **separate** evaluator is needed because generators praise their own work.

**Verdict: proven.** In a plugin, verification has to be **enforced**: a hook or script with an exit code, or a separate subagent. Instructions alone are not enough.

### 2.6 Exploration and multiple variants: real but modest gains

- "Enabling Creative Exploration for Vibe Design Agents" (https://arxiv.org/abs/2609.15078, full text). A pre-pass proposes K = 3 design directions, each committing together a **seed colour, light/dark mode, headline and body fonts, and corner radius**, with a typicality weight and a Safe/Premium/Experimental tier. A policy samples one.
  - This is almost exactly the parameter surface of the Udixio theme API.
  - Offline: coverage rose from 1 option to about 3, and the best judge win/loss ratio was 1.32.
  - Online randomised study, 3.39M tasks: thumbs-down per 1,000 screens fell **14.6%, CI [-32.8, +3.5], not significant**. Summed DAU fell 1.3% (significant), and the share completed within 100 s fell 1.3% (significant).
  - Diversity costs almost nothing and may please users. It is not a proven quality win.
- Verbalized Sampling (ICML 2026, https://arxiv.org/abs/2510.01171): 1.6-2.1x diversity in creative writing at comparable quality. This is the cheap way to get the K directions.
- The Anthropic harness post also lets the generator choose between "refine" and "pivot" after each critique.

**Verdict: proven for diversity, weak for quality.** Use variants mainly as a **way to elicit preferences** (2.3), not as best-of-N.

### 2.7 Learning from designer feedback

Apple's CHI 2026 paper (https://arxiv.org/abs/2509.16779): 21 designers gave 1,500 annotations as comments, sketches and direct edits. Models fine-tuned on these beat ranking-based RLHF and GPT-5. A plugin cannot fine-tune, but the transferable lesson is that **critique with a rationale and a location carries more signal than a score**.

---

## 3. New technology (2025-2026): what it is, and how strong the evidence is

| Technology | Status (primary source where available) | Evidence of quality gain |
|---|---|---|
| **Figma MCP server** (Dev Mode, June 2025 beta; remote server https://mcp.figma.com/mcp). Sources: https://www.figma.com/blog/introducing-figma-mcp-server/, https://github.com/figma/mcp-server-guide | get_design_context, get_screenshot, get_variable_defs and create_design_system_rules. Code Connect maps Figma components to code components. Default output is React + Tailwind with arbitrary pixel values, and the guide says to swap these for project tokens. | **Claimed only.** The blog has no benchmark. Relevant to Udixio only for clients who have Figma files. A Code Connect mapping to Udixio components is a possible later step. |
| **Google Stitch + DESIGN.md** (Stitch relaunched March 2026; DESIGN.md open-sourced 2026-04-21). Sources: https://blog.google/innovation-and-ai/models-and-research/google-labs/stitch-design-md/, https://github.com/google-labs-code/design.md | Alpha spec. YAML tokens (colors, typography, rounded, spacing, components, motion) plus prose sections in a fixed order through "Do's and Don'ts". CLI: lint (WCAG AA contrast, broken references), diff, and export to json-tailwind, css-tailwind or dtcg. Stitch has a remote MCP server and stitch-skills (extract-design-md, manage-design-system) **[secondary, Nov 2026]**. | **No controlled study** found. Large adoption: the VoltAgent/awesome-design-md collection reportedly has 35K to 100K+ stars **[unverified counts]**. This is the de facto interchange format for the "brand identity" layer. |
| **v0 Design Systems 2.0** (announced 2026-06-25 per secondary sources; https://x.com/v0/status/2070187537369583778) | Import from GitHub, npm, Storybook or Figma. v0 builds a starter app for review before saving the system as a team skill (v0.json). Material 3, Primer, Carbon, Fluent and Cloudscape are built in. The earlier route was a shadcn registry served over MCP (https://vercel.com/blog/ai-powered-prototyping-with-design-systems). | Claimed. The pattern is worth copying: **verify the agent's understanding with a generated specimen page before it is trusted**. |
| **Lovable design systems** (on every paid plan since about Aug 2026, https://x.com/Lovable/status/2090079350783926355) | "Describe your brand or upload guidelines". Brand rules extracted from guidelines, screenshots and Figma. | Claimed. |
| **Claude Design** (launched 2026-04-17, https://www.anthropic.com/news/claude-design-anthropic-labs) | **Not discontinued.** The standalone claude.ai/design closes on **2026-12-14** and the product moves into Claude Artifacts, design systems included (https://support.claude.com/en/articles/17440474-move-from-standalone-claude-design-to-claude). That page does not mention Claude Code. **[unverified]** A secondary source says /design-sync and its MCP in Claude Code still point at the closing site. | The closure does not make DESIGN.md obsolete. DESIGN.md is Google's open format, not Anthropic's. |
| **Playwright MCP** (https://github.com/microsoft/playwright-mcp) | Accessibility-tree snapshot by default. --caps=vision adds coordinate tools. Full-page and element screenshots. browser_emulate_media sets colour scheme, **reduced motion**, forced colours and contrast. Viewport and device emulation. | It is the instrument of 2.1. Its media emulation covers the repository's own light/dark/reduced-motion check. |
| **Chrome DevTools MCP** (preview 2025-09-23, https://developer.chrome.com/blog/chrome-devtools-mcp) | Live Chrome, performance traces, Lighthouse (v0.19), accessibility skills, attaching to a running session (M144+). | Instrument only. Useful for runtime checks that a screenshot misses (focus, CLS from motion). |
| **Visual diff for agents** (pixelmatch/SSIM wrappers such as https://github.com/lbframe/agent-visual-diff and BlazeDiff) | Deterministic diffs with ranked regions and JSON output. | Community tools with no studies. Useful for regression checks ("the brand theme did not break component X"), not for taste. |
| **W3C DTCG 2025.10** (https://www.w3.org/community/design-tokens/2025/10/28/design-tokens-specification-reaches-first-stable-version/) | First stable version, with Format, Color and Resolver (light/dark) modules. Not a W3C standards-track document. | It is the interchange format for tokens. DESIGN.md exports to it. |

### Brand extraction: what actually works

- **From a URL:** reading computed styles from the **rendered DOM** in headless Chromium (CSS variables, the most-used colours by area, @font-face declarations, radii) is deterministic and reliable. Tools such as designlang (https://designlang.vercel.app/), Dembrandt (https://www.dembrandt.com/) and Masumi's DESIGN.md generator all use this approach, and Stitch can also extract from a URL. The imehr brand-extractor plugin (https://github.com/imehr/brand-extractor-plugin) adds a generator-critic loop with "5 quality gates". **None of these have independent accuracy benchmarks [all claimed].**
- **From a PDF:** hex, RGB and Pantone values written as text or vector data come out reliably. Colours sampled from raster images are approximate. Guidelines also mix print and screen values (Check Point's guide warns that its digital colours differ from Pantone). The practical advice from practitioners (https://thecreativelever.com/resources/ai-ready-brand-guidelines/) is to convert every value into role-named tokens. No benchmark found.
- **From a logo:** k-means on pixels with near-white and near-black filtered out, which gives an approximate palette (vendor descriptions).
- **Why this is easier for Udixio:** @udixio/theme derives the whole M3 scheme from a **source colour** plus optional custom colours, a variant and a contrast level. Extraction only needs one dominant brand hue, a few semantic custom colours and two font families, all of which can be extracted reliably. It does not need a full palette, which can be extracted only approximately. The engine guarantees contrast; DESIGN.md's lint can re-check it.

---

## 4. Proven vs claimed

| Claim | Status | Basis |
|---|---|---|
| A separate screenshot critic with structured feedback improves generated UI | **Proven** (moderate, +6-18% on judge scores) | 2604.05839, RubSE, FronTalk, practitioner lab |
| Unguided "look at it and improve it" self-refinement helps | **Mostly false** (+1.5%; below single-shot in some cells; 11-21% collapse) | 2604.05839, RubSE, Design2Code |
| Keep the best round rather than the last | **Proven** (best-of-cycles +17.8% against +8.7% for the last round; Anthropic author preferred middle iterations) | 2604.05839, Anthropic post |
| VLM critics locate specific faults reliably | **False** (24.7% exact diagnosis; 18-82% false alarms) | AUV-Bench, ScreenProof |
| A design-system registry or component library raises compliance | **Proven, small n** (95.08%) | CHI 2026 extended abstract |
| Agents know a design language only as well as its public docs | **Proven** (91-99% for M3 Expressive against 14-46% for poorly documented systems) | ScreenProof Appendix D |
| Explicit design criteria in the prompt move output away from defaults | **Supported** (qualitative, plus lab levers) | Anthropic post, practitioner lab |
| Agents run the verification they are told to run | **False** (73% skip the self-audit, 44.5% never open the design) | VISTA |
| Pairwise choices capture taste better than written preferences | **Supported** (12-user online study, alpha 0.25 data) | 2604.09876, DesignPref |
| A persona-panel judge beats a single judge | **Supported** (r 0.716 to 0.922) | 2607.28439 |
| Multi-variant theme exploration improves user satisfaction | **Not shown** (diversity up; thumbs-down -14.6% with CI crossing 0) | 2609.15078 |
| DESIGN.md improves brand consistency | **Claimed** (no study; strong adoption) | Google, community |
| Figma MCP, v0 DS 2.0 or Lovable DS improve accuracy | **Claimed** | vendor posts |
| URL, PDF or logo brand extractors are accurate | **Claimed** (no benchmarks) | vendor and community tools |
| Model X designs best | **Unstable** (leaderboards disagree; one blind test of 287 designs could not separate most models **[unverified]**) | Design Arena, blogs |

---

## 5. Ranked mechanisms for a plugin backed by a design system

Ranked by strength of evidence × expected value for Udixio.

1. **Ground generation in the design system through a cheap machine-readable manifest plus documentation the agent can fetch.** This covers the components with their props, slots, variants and "when to use"; the theme API; the tokens; and the wrapper pattern. Evidence: registry compliance of 95%, and the ScreenProof finding that knowledge equals public docs. Value: highest. Udixio's documentation is the agent's knowledge, so **documentation gaps are capability gaps** (this confirms the maintainer's "docs first" rule). A project-level manifest of the client's own wrappers and components belongs here too.
2. **Enforced, separate verification by rendering the page and critiquing the screenshot**, through Playwright MCP with light/dark and reduced-motion emulation. The critique should be rubric-typed, give 1-3 prioritised targets per round, run at most about 3 rounds and keep the best round. It should run as a subagent or hook with an exit code, not as a suggestion. Evidence: 2604.05839, RubSE, VISTA and the Anthropic post. Value: very high.
3. **Deterministic checks before any VLM judgment**: contrast via the theme engine or design.md lint; no raw colours, radii or spacing outside tokens; touch targets; overflow; focus visibility; reduced motion. Evidence: critic false alarms and diagnosis ceilings (ScreenProof, AUV-Bench, PRISM). Value: high and cheap.
4. **Explicit design criteria and calibrated few-shot critique examples**, so that output moves away from defaults: quality, originality, craft and function, with the brand as an explicit criterion. Watch the wording effects. Evidence: Anthropic post, UICrit (+55%), practitioner lab. Value: high, at the cost of writing a few-shot set.
5. **Brand intake as a structured identity file (DESIGN.md, exported to DTCG) mapped onto the Udixio theme API** (source colour, variant, contrast, custom colours, the two font families, shape, motion). Extract deterministically from the rendered DOM of a URL, or from text and vector values in a PDF; ask when unsure. Evidence: format adoption (no quality study), extraction methods (claimed). Value: high, because it is what makes output "the company's" and lets other tools (Stitch, Claude, v0) share the same brand file.
6. **Preference elicitation through 2-3 concrete theme directions** (Safe/Premium/Experimental), each a coherent set of seed colour, fonts, radius and mode, rendered as a specimen page with real Udixio components. The client picks; the agent does not guess. Evidence: 2609.15078, 2604.09876, DesignPref, Verbalized Sampling. Value: medium-high for the first brand setup, low for each screen.
7. **A specimen page that verifies the agent's understanding before the brand is committed** (the v0 DS 2.0 pattern): render every core component under the new theme, check it, then save. Evidence: vendor pattern plus 2.1. Value: medium-high, and it doubles as the client's living style guide.
8. **A judge panel of personas grounded in the brand's audience** for important pages. Evidence: one preprint (r 0.92). Value: medium, at higher cost; keep it optional.
9. **A pixel-diff regression after theme or wrapper changes.** No quality evidence; useful to catch breakage. Value: medium-low.
10. **Figma MCP / Code Connect integration.** Claimed only, and useful only for clients who work in Figma. Value: low for now; worth documenting as an optional input.

**Do not invest in:** best-of-N with a VLM picking the winner (judges agree with humans 60-80% at best and favour outputs like their own); unbounded refine loops (collapse); choosing a model from a leaderboard (rankings unstable, defaults only).

---

## 6. What this means for evaluating the plugin itself

No public benchmark covers "brand-appropriate UI on a custom design system", so the plugin needs a small in-house eval. Assemble about 10-20 briefs × 3 brands × 3 frameworks. Score them three ways:
- deterministic checks (token compliance, contrast, a11y);
- a FigmaEval-style rubric judged by a calibrated critic;
- blind pairwise review by the maintainer, comparing with and without the plugin.

The pairwise review is the only signal that the literature trusts. Report win rates with intervals, as Design Arena and UI-Bench do.

---

## Sources (primary unless noted)

- Design Arena methodology: https://notes.designarena.ai/methodology/ ; MSRA/OpenDesign note: https://notes.designarena.ai/how-microsoft-research-asia-used-design-arena-to-validate-their-aesthetic-coding-benchmark/
- Design2Code: https://arxiv.org/html/2403.03163v3
- Critic-in-the-loop: https://arxiv.org/html/2604.05839
- RubSE: https://arxiv.org/html/2608.24138v1
- ScreenProof: https://arxiv.org/html/2611.10234
- Vibe design exploration: https://arxiv.org/html/2609.15078
- AUV-Bench 2609.34854; PRISM 2606.00592; VISTA 2605.26144; FronTalk 2601.04203; 1D-Bench 2602.18548; FigmaEval 2611.32321; UI-Bench 2508.20410; CANVAS 2511.20737; WebGen-V 2510.15306; AesCoder/OpenDesign 2510.23272 (all at https://arxiv.org/abs/<id>)
- Judges and taste: UICrit 2407.08850; visual-prompting critique 2412.16829; DesignPref 2511.20513; GenUI personalisation 2604.09876; ESPP persona panel 2607.28439; MLLM UI judge 2510.08783; designer-feedback fine-tuning 2509.16779
- Verbalized Sampling: https://arxiv.org/abs/2510.01171
- Design-system compliance (CHI 2026 extended abstract): https://doi.org/10.1145/3772363.3798616
- Anthropic harness design: https://www.anthropic.com/engineering/harness-design-long-running-apps
- Claude Design migration: https://support.claude.com/en/articles/17440474-move-from-standalone-claude-design-to-claude ; launch: https://www.anthropic.com/news/claude-design-anthropic-labs
- DESIGN.md: https://github.com/google-labs-code/design.md ; https://blog.google/innovation-and-ai/models-and-research/google-labs/stitch-design-md/
- Figma MCP: https://www.figma.com/blog/introducing-figma-mcp-server/ ; https://github.com/figma/mcp-server-guide
- Playwright MCP: https://github.com/microsoft/playwright-mcp ; Chrome DevTools MCP: https://developer.chrome.com/blog/chrome-devtools-mcp
- v0: https://vercel.com/blog/ai-powered-prototyping-with-design-systems ; https://x.com/v0/status/2070187537369583778 (secondary details)
- DTCG 2025.10: https://www.w3.org/community/design-tokens/2025/10/28/design-tokens-specification-reaches-first-stable-version/
- Practitioner lab (not peer reviewed): https://github.com/arunkumar3/ai-frontend-design-lab
