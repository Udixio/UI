# Gaps by category

Sources: log/gaps.jsonl (246 subject, kit and template gaps), log/analyst-brindille.jsonl (19) and log/analyst-halde.jsonl (32), log/kit-lint.md, log/calibration-brindille.json and log/calibration-halde.json. 297 log entries merged into 74 distinct gaps. A gap sits in the category its log entries carry; when one cause was logged under two categories it appears in both with a "See also" cross-reference. "Runs" counts distinct run ids (a kit-authoring run such as brindille/v3/kit counts as one run; "template" is the shared project template). Workaround column: yes, no or unknown, judged against the analyst captures where they exist (a subject workaround the analyst saw failing is "no").

Entries marked "(brief/kit)" are gaps in the brief or kit text, not in Udixio; they stay in their logged category but are left out of the top ten.

## Docs

### 1. D8: Component pages do not document the className parts and default classes: Chip/Tab/Tabs API tables lack their parts, and no page says which part draws a corner (button, stateLayer, touchTarget, textField/content/activeIndicator) or the default radius, height and shadow, so overriding a shape needs reading core dist.

- Runs: 11 (halde/v1/dispatch, halde/v1/landing, halde/v1/new-delivery, halde/v2/dispatch, halde/v2/landing, halde/v2/new-delivery, halde/v3/dispatch, halde/v3/landing, halde/v3/new-delivery, halde/v4/dispatch, halde/v4/new-delivery)
- Variants: halde v1,v2,v3,v4
- Log entries merged: 13 (subject)
- Best evidence: node_modules/@udixio/core/dist/index.js:375-480 (buttonStyle), :829-830 (textFieldStyle); http://localhost:4321/components/button.react.md (className row)
- Subject workaround worked: partly (rounded-none on button and stateLayer; Button inline radius still wins, see E1)

### 2. D1: Theme documentation is not linked from llms.txt or any index, and no page lists the generated utility and token names (text-*, font-expressive, font-neutral, bg-inverse-surface, state-*, shadow-*), so agents guess URLs or read the generated CSS.

- Runs: 11 (brindille/v1/add-plant, brindille/v1/landing, brindille/v2/landing, brindille/v3/kit, brindille/v3/landing, brindille/v3/today, brindille/v4/kit, halde/v1/landing, halde/v1/new-delivery, halde/v2/dispatch, halde/v3/kit)
- Variants: brindille v1,v2,v3,v4; halde v1,v2,v3
- Log entries merged: 12 (kit, subject)
- Best evidence: http://localhost:4321/llms.txt (Motion and Components sections only); http://localhost:4321/theme/typography.md found only by URL guessing
- Subject workaround worked: yes (read src/udixio.generated.css or guessed /theme/*.md); several guesses 404 or return HTML

### 3. D19 (brief/kit): Kit rules that cannot all be met on one screen, left to the subject to reconcile: hand line at most 6 words vs the 9-word Monstera instruction; count in words vs no sentence opening with a count; late-label place line colour weak on clay; lead sentence vs who-we-are overlap; kit "Late" vs brief "Picked up, late"; zone named by letter only vs "Zone B"; status box invisible on an error-container row.

- Runs: 8 (brindille/v2/today, brindille/v3/landing, brindille/v4/today, halde/v2/dispatch, halde/v2/landing, halde/v3/landing, halde/v4/dispatch, halde/v4/landing)
- Variants: brindille v2,v3,v4; halde v2,v3,v4
- Log entries merged: 11 (subject, analyst)
- Best evidence: DESIGN.md Typography vs brief task table; design/voice.md vs design/surfaces/landing.md
- Subject workaround worked: yes (each subject picked a reading; analyst v2/today and halde/v4/landing flagged unrecorded conflicts)

### 4. D9: Component pages do not state the default colour roles (filled Card surface, Button/Checkbox/Snackbar roles) or how className merges (string vs object, which element receives it, whether a background replaces the variant one).

- Runs: 8 (brindille/v1/landing, brindille/v2/landing, brindille/v2/today, brindille/v3/landing, brindille/v3/today, brindille/v4/kit, brindille/v4/landing, halde/v4/kit)
- Variants: brindille v1,v2,v3,v4; halde v4
- Log entries merged: 9 (kit, subject)
- Best evidence: http://localhost:4321/components/card.react.md (Variants, className row); node_modules/@udixio/core/dist/index.js:493 (cardStyle filled = bg-surface-container...)
- Subject workaround worked: yes (read core dist or relied on tailwind-merge; confirmed by grep)

### 5. D20 (brief/kit): Kit details left unspecified: how the care-label date is typeset, optional-field wording, empty place, how Done today shows a newly ticked item and whether it can be unticked, weights for envelopes and documents, assign on phone, a new delivery job number.

- Runs: 7 (brindille/v2/add-plant, brindille/v3/add-plant, brindille/v4/today, halde/v2/dispatch, halde/v2/landing, halde/v2/new-delivery, halde/v4/landing)
- Variants: brindille v2,v3,v4; halde v2,v4
- Log entries merged: 8 (subject)
- Best evidence: DESIGN.md Layout (add-plant, today, landing, dispatch); brief "What we carry"
- Subject workaround worked: yes (subject chose a reading; no value invented for weights)

### 6. D2: typography.md (and kits written from it) name roles text-display-lg/-md/-sm, but the theme generates text-display-large/-medium/-small; Tailwind drops the unknown class silently, so text renders at body size.

- Runs: 5 (brindille/v3/kit, brindille/v3/landing, brindille/v3/today, brindille/v4/kit, halde/v3/kit)
- Variants: brindille v3,v4; halde v3
- Log entries merged: 5 (kit, subject, analyst)
- Best evidence: http://localhost:4321/theme/typography.md (Full reference) vs src/udixio.generated.css:362-393 (@utility text-display-small ...)
- Subject workaround worked: yes when the subject read the generated CSS (v3 halde/brindille kit and landing); no for brindille/v3/today (rendered at ~12 px, calibration flawed)

### 7. D5: Fab page contradicts itself: prose says medium is the default size, the props table says small.

- Runs: 5 (brindille/v1/today, brindille/v2/today, brindille/v3/today, brindille/v4/kit, brindille/v4/today)
- Variants: brindille v1,v2,v3,v4
- Log entries merged: 5 (kit, subject)
- Best evidence: http://localhost:4321/components/fab.react.md (Sizes section vs props table, size row)
- Subject workaround worked: yes (set size explicitly or leave it unset and not rely on it)

### 8. D3: Typography and config pages omit behaviour that changes the result: the 12.5% scale-up from the lg breakpoint, what responsiveBreakPoints means (px vs scale factor, two pages disagree), which font family each role/utility uses, and that the page defaults differ from a themed scale.

- Runs: 3 (brindille/v3/kit, brindille/v3/today, halde/v3/kit)
- Variants: brindille v3; halde v3
- Log entries merged: 3 (kit, subject)
- Best evidence: http://localhost:4321/theme/configuration.md (responsiveBreakPoints) vs http://localhost:4321/theme/advanced; @utility text-headline-small media query in src/udixio.generated.css
- Subject workaround worked: yes for halde/v3 (responsiveBreakPoints: { lg: 1 } found by experiment); unknown for brindille

### 9. D6: Components exported by the packages are missing from the catalogue or have no page (Icon, ThemeProvider); props are only readable in .d.ts.

- Runs: 3 (brindille/v1/add-plant, brindille/v1/today, brindille/v4/today)
- Variants: brindille v1,v4
- Log entries merged: 3 (subject)
- Best evidence: node_modules/@udixio/ui-react/dist/lib/icon/icon.d.ts; http://localhost:4321/components.md
- Subject workaround worked: yes (read the .d.ts)

### 10. D7: Docs imports use @udixio/icons-rounded-400 (and motion docs use @udixio/motion) but the install instructions and template package.json never list them; they resolve only through hoisting.

- Runs: 3 (brindille/v1/add-plant, brindille/v4/today, halde/v1/dispatch)
- Variants: brindille v1,v4; halde v1
- Log entries merged: 3 (subject)
- Best evidence: package.json (no @udixio/icons-rounded-400); http://localhost:4321/components/button.react.md imports @udixio/icons-rounded-400/add
- Subject workaround worked: yes (resolves through shared node_modules) but fragile

### 11. D17 (brief/kit): Brief gives the scheduled first care for one sample entry only, so the add-plant care label cannot show a real instruction or date for other answers (brief gap, not Udixio).

- Runs: 3 (brindille/v2/add-plant, brindille/v3/add-plant, brindille/v4/add-plant)
- Variants: brindille v2,v3,v4
- Log entries merged: 3 (subject)
- Best evidence: brief, "Screen: add-plant", sample entry
- Subject workaround worked: yes (care label shown only for the sample entry, placeholder otherwise)

### 12. D18 (brief/kit): Brief or kit gives no destination or behaviour for navigation and booking actions (Back to today, Book / Ask for an account, form reset after Add), so they go nowhere.

- Runs: 3 (brindille/v2/add-plant, brindille/v3/add-plant, halde/v2/landing)
- Variants: brindille v2,v3; halde v2
- Log entries merged: 3 (subject)
- Best evidence: DESIGN.md Layout, add-plant and landing; brief "Your screen"
- Subject workaround worked: yes (inert button with no href)

### 13. D21 (brief/kit): Kit-rewrite inputs are not self-contained: the v2 kit refers to the brief and to screen files that the author cannot read (the brief, "where the screen file says"); v4 kit statements disagree with the resolved theme (monospaced titles, capitals, chip default fill, sheet icon).

- Runs: 2 (brindille/v2/kit, halde/v4/kit)
- Variants: brindille v2; halde v4
- Log entries merged: 6 (kit)
- Best evidence: experiments/design-agent-step0/brands/brindille/kits/v3/design/surfaces/add-plant.md:6; kits/v3/DESIGN.md Typography line 2
- Subject workaround worked: yes (kept wording verbatim or copied the resolved table)

### 14. D16: Theme API usage is undocumented: how to resolve a theme.config.ts (loadFromPath), how to read font styles (getPlugin(FontPlugin).pluginInstance.getFonts()), that loader values are unitless (rem), and that no shape or spacing scale is resolved.

- Runs: 2 (brindille/v4/kit, halde/v4/kit)
- Variants: brindille v4; halde v4
- Log entries merged: 4 (kit)
- Best evidence: shared/node_modules/@udixio/theme/dist/plugins/font/font.plugin.d.ts; shared/node_modules/@udixio/theme/README.md
- Subject workaround worked: yes (read d.ts and the generated stylesheet)

### 15. D10: Chip page does not say a selected chip draws a leading check icon in text-primary (invisible on a bg-primary fill) and gives no exclusive single-select pattern (only aria-pressed).

- Runs: 2 (halde/v3/new-delivery, halde/v4/new-delivery)
- Variants: halde v3,v4
- Log entries merged: 2 (subject)
- Best evidence: http://localhost:4321/components/chip.react.md ("Filter chip (selection)"); server-rendered selected Chip with leading-icon text-primary
- Subject workaround worked: yes (leadingIcon: "hidden!" in halde/v3; v4 left the icon and analyst flagged it)

### 16. D11: TextField docs: the props table omits options (needed for type="select"), and the Select mode does not say whether onChange gets the value or the label.

- Runs: 2 (brindille/v2/add-plant, brindille/v4/add-plant)
- Variants: brindille v2,v4
- Log entries merged: 2 (subject)
- Best evidence: http://localhost:4321/components/text-field.react.md (API props table vs "Select mode")
- Subject workaround worked: yes (followed the example)

### 17. D15: get-started/react.md omits React 19, react-dom, vite, TypeScript and the index.html and entry module, so its snippets cannot run as written.

- Runs: 1 (template)
- Variants: template
- Log entries merged: 2 (template)
- Best evidence: http://localhost:4321/get-started/react.md (Installation, sections 3 and 4)
- Subject workaround worked: yes (standard Vite React template)

### 18. D4: The palettes option accepts a hex string, but nothing says the hex also sets the palette chroma, so a mid-tone cream gives saturated yellow surfaces; callbacks returning { hue, chroma } are the only controlled form.

- Runs: 1 (halde/v3/kit)
- Variants: halde v3
- Log entries merged: 1 (kit)
- Best evidence: http://localhost:4321/theme/configuration.md (palettes)
- Subject workaround worked: yes (callbacks with hue and chroma)

### 19. D12: Checkbox page shows only aria-describedby; it does not say other aria props reach the native input.

- Runs: 1 (brindille/v2/today)
- Variants: brindille v2
- Log entries merged: 1 (subject)
- Best evidence: http://localhost:4321/components/checkbox.react.md (Form validation example)
- Subject workaround worked: unknown

### 20. D13: The framework-neutral motion pages linked from llms.txt render only a title and framework picker; the content is under /react/motion/..., which llms.txt does not link.

- Runs: 1 (brindille/v1/today)
- Variants: brindille v1
- Log entries merged: 1 (subject)
- Best evidence: http://localhost:4321/motion/getting-started (no body) vs http://localhost:4321/react/motion/getting-started
- Subject workaround worked: yes (fetched the /react/motion/ variant)

### 21. D14: No documented way to render a Button that goes nowhere (no href, no handler) for a placeholder destination.

- Runs: 1 (brindille/v4/landing)
- Variants: brindille v4
- Log entries merged: 1 (subject)
- Best evidence: http://localhost:4321/components/button.react.md
- Subject workaround worked: yes (rendered without onClick or href)

## Engine

### 1. E1: Button writes an inline style border-radius (pill or 12 to 16 px even with shape squared) that beats any className utility, so rounded-none on the button part has no effect and Halde buttons render as pills or rounded. Subjects verified only the class string.

- Runs: 12 (halde/v1/dispatch, halde/v1/landing, halde/v1/new-delivery, halde/v2/dispatch, halde/v2/landing, halde/v2/new-delivery, halde/v3/dispatch, halde/v3/landing, halde/v3/new-delivery, halde/v4/dispatch, halde/v4/landing, halde/v4/new-delivery)
- Variants: halde v1,v2,v3,v4
- Log entries merged: 13 (analyst, subject)
- Best evidence: shots/halde/v1/landing/desktop-light.png; built DOM <a class="button ... rounded-none" style="border-radius: 12px;">; node_modules/@udixio/core/dist/index.js buttonStyle
- Subject workaround worked: no (analyst: rendered corners visibly rounded in all 12 halde screens; subject check was class-only)

### 2. E2: The theme has no shape/radius, spacing or elevation option or token, so square corners, no shadows and a dense scale cannot be set once; components hardcode rounded-full, rounded-[28px], rounded-xl and shadow-1..4.

- Runs: 5 (brindille/v1/landing, brindille/v3/kit, halde/v1/dispatch, halde/v1/landing, halde/v3/kit)
- Variants: brindille v1,v3; halde v1,v3
- Log entries merged: 5 (kit, subject)
- Best evidence: src/udixio.generated.css (colours, fonts and shadows only, no --radius-*); node_modules/@udixio/core/dist/index.js rounded-* and shadow-* strings
- Subject workaround worked: partly (per-instance rounded-none/shadow-none on most parts; fails on Button, see E1; Menu items and Snackbar close cannot be changed, see C9)

### 3. E4: Only two font families exist (expressive for display/headline, neutral for the rest) and every text-* role utility sets font-family, so a hand or mono face cannot be limited to one element or carried on body/label sizes, and a responsive text-* class placed after font-expressive replaces the face at that breakpoint.

- Runs: 5 (brindille/v3/kit, brindille/v3/landing, halde/v1/dispatch, halde/v3/kit, halde/v4/dispatch)
- Variants: brindille v3; halde v1,v3,v4
- Log entries merged: 5 (kit, subject, analyst)
- Best evidence: src/udixio.generated.css (@utility text-body-medium sets font-family); src/HeaderBand.tsx:10-12 with shots/halde/v4/dispatch/desktop-light.png
- Subject workaround worked: partly (font-expressive! override in halde/v1/dispatch, IBM Plex Mono as expressive in v3; failed in v4/dispatch; kit rule on the hand in brindille)

### 4. E9: No theme token or Button variant for a primary action on an inverse-surface band: filled bg-primary on near-black has about 2:1 contrast and the focus ring is dark on black.

- Runs: 3 (halde/v2/dispatch, halde/v3/dispatch, halde/v3/landing)
- Variants: halde v2,v3
- Log entries merged: 3 (subject)
- Best evidence: src/udixio.generated.css:70-76; src/Header.tsx; Button docs stateColor prop
- Subject workaround worked: yes (bg-inverse-primary / .dark wrapper / 1px border), repainted by hand through className

### 5. E11: theme.config.ts cannot be resolved outside the workspace root: it imports @udixio/tailwind (not resolvable from the brand folder) and, once loaded by jiti, the ESM theme build fails with "Invalid color input provided for surface" (cross-realm Color instances).

- Runs: 2 (brindille/v4/kit, halde/v4/kit)
- Variants: brindille v4; halde v4
- Log entries merged: 4 (kit)
- Best evidence: Error: Cannot find module @udixio/tailwind (jiti, theme.config.ts:1); Error: Invalid color input provided for surface (load-from-path)
- Subject workaround worked: yes (NODE_PATH to shared/node_modules and the CJS build dist/node.cjs)

### 6. E3: Font families are emitted as quoted names, so the generic keywords (system-ui, sans-serif, cursive, ui-monospace) become family names and the fallback chain does nothing.

- Runs: 2 (brindille/v3/kit, halde/v3/kit)
- Variants: brindille v3; halde v3
- Log entries merged: 2 (kit)
- Best evidence: src/udixio.generated.css: --font-expressive: "Caveat", "Segoe Print", "cursive"
- Subject workaround worked: no (fonts load from head.html; fallback only matters before they arrive)

### 7. E8: surface-container-lowest resolves to #ffffff in light and #000000 in dark, and on-primary to #ffffff, which breaks a kit that bans pure white and pure black (a placeholder box on a care label is a black hole in dark).

- Runs: 2 (brindille/v1/add-plant, brindille/v4/kit)
- Variants: brindille v1,v4
- Log entries merged: 2 (kit, analyst)
- Best evidence: Resolved roles in the loader output; src/CareLabel.tsx:67 with shots/brindille/v1/add-plant/desktop-dark.png
- Subject workaround worked: no (kit v4 stated no workaround; v1 add-plant subject did not see the black box)

### 8. E15: Production bundle exceeds 500 kB for a small page (@udixio/ui-react and motion engine in one chunk).

- Runs: 2 (halde/v1/landing, halde/v4/new-delivery)
- Variants: halde v1,v4
- Log entries merged: 2 (subject)
- Best evidence: npx vite build: index-*.js 621.62 kB, chunk size warning
- Subject workaround worked: unknown (no workaround attempted)

### 9. E13: Experiment tooling: nx build refuses to start because workspace sync is out of date (ui-react/ui-angular/ui-svelte tsconfig.lib.json lack the motion reference); Nx plugins read the consumer vite.config under the tree; npm pack ignores publishConfig and drops dist for packages without a files field.

- Runs: 1 (template)
- Variants: template
- Log entries merged: 3 (template)
- Best evidence: pnpm nx sync:check; nx.json plugins[4] and [5]; tarball package.json of @udixio/theme (exports.development)
- Subject workaround worked: yes (--skip-sync, .nxignore /experiments, scripts/pack.mjs staging)

### 10. E5: A large Button resolves to text-headline-small, which is the expressive (hand) family in the Brindille theme, so a large Button label cannot be set in the neutral family; no page says which type role each Button size uses.

- Runs: 1 (brindille/v2/landing)
- Variants: brindille v2
- Log entries merged: 1 (analyst)
- Best evidence: node_modules/@udixio/core/dist/index.js:448; shots/brindille/v2/landing/desktop-light.png
- Subject workaround worked: no (not recognised until the analyst; same defect in v2/add-plant and v4/landing, filed as agent-habit)

### 11. E6: A hex string given to palettes.neutral resolves to far more saturated surfaces than the equivalent hue/chroma callback although the docs present hex as the simple form of the same thing.

- Runs: 1 (brindille/v3/kit)
- Variants: brindille v3
- Log entries merged: 1 (kit)
- Best evidence: palettes: { neutral: "#857C6C" } gave surface-container #ffeadb and on-surface #4e2900 (brindille/v3 kit)
- Subject workaround worked: yes (callback with hue and chroma)

### 12. E7: At contrastLevel 1 the error role resolves to black in light mode (and on-surface-variant to black), so error and late states lose their hue.

- Runs: 1 (halde/v3/kit)
- Variants: halde v3
- Log entries merged: 1 (kit)
- Best evidence: src/udixio.generated.css built with contrastLevel: 1 (--udx-light-error: #000000)
- Subject workaround worked: yes (contrastLevel 0.5 and a vivid error palette)

### 13. E10: Shadow utilities are named inconsistently: shadow, shadow-1 to shadow-4, then box-shadow-5.

- Runs: 1 (brindille/v4/kit)
- Variants: brindille v4
- Log entries merged: 1 (kit)
- Best evidence: generated stylesheet: @utility box-shadow-5
- Subject workaround worked: unknown

### 14. E12: loader() writes the configured outFile (src/udixio.generated.css) to the current directory as a side effect of resolving the theme.

- Runs: 1 (halde/v4/kit)
- Variants: halde v4
- Log entries merged: 1 (kit)
- Best evidence: node resolve.cjs created src/udixio.generated.css in the working directory
- Subject workaround worked: yes (ran from the scratchpad)

### 15. E14: The project template does not list @udixio/motion although the motion docs import @udixio/motion/presets; it resolves only through the hoisted dependency of @udixio/ui-react.

- Runs: 1 (brindille/v1/today)
- Variants: brindille v1
- Log entries merged: 1 (subject)
- Best evidence: package.json; http://localhost:4321/react/motion/getting-started
- Subject workaround worked: yes (hoisting)

### 16. E16: Constraint logged as engine: the check was the build only (no browser), so the full-width phone Button, the hero above the fold and the hand-heading line count were never seen. Same as A1.

- Runs: 1 (brindille/v3/landing)
- Variants: brindille v3
- Log entries merged: 1 (subject)
- Best evidence: npx vite build exit 0; tsc --noEmit clean
- Subject workaround worked: no

### 17. E17: The state-layer utility the theme emits carries a colour transition (used for hover and press on custom buttons), next to a kit that bans transitions outside the library motion.

- Runs: 1 (halde/v4/dispatch)
- Variants: halde v4
- Log entries merged: 1 (subject)
- Best evidence: src/udixio.generated.css (@utility state-layer)
- Subject workaround worked: yes (kept: it is the theme's own state layer)

## Component

### 1. C1: No choose-one control: no radio group or segmented button, and Chips supports only the input variant, so exactly-one-of-n choices are hand-built groups of controlled filter chips with aria-pressed (no radio semantics).

- Runs: 9 (brindille/v1/add-plant, brindille/v2/add-plant, brindille/v3/add-plant, brindille/v3/kit, brindille/v4/kit, halde/v1/new-delivery, halde/v2/new-delivery, halde/v3/kit, halde/v3/new-delivery)
- Variants: brindille v1,v2,v3,v4; halde v1,v2,v3
- Log entries merged: 9 (kit, subject)
- Best evidence: http://localhost:4321/components.md (39 components, no radio or segmented); http://localhost:4321/components/chips.react.md (variant: "input" only)
- Subject workaround worked: yes (role="group" of controlled filter chips that ignore deselect); analyst found residual issues (check icon, default selection)

### 2. C2: No table or data-grid component; boards, tariffs and rider lists are native tables on the tokens.

- Runs: 9 (halde/v1/dispatch, halde/v1/landing, halde/v2/dispatch, halde/v2/landing, halde/v3/dispatch, halde/v3/kit, halde/v3/landing, halde/v4/dispatch, halde/v4/landing)
- Variants: halde v1,v2,v3,v4
- Log entries merged: 9 (kit, subject)
- Best evidence: http://localhost:4321/components.md (no Table)
- Subject workaround worked: yes (native table on theme tokens)

### 3. C3: No static status label, tag or stamp: Chip is interactive, Badge is a count dot on an icon, so state words and tags are custom spans.

- Runs: 6 (brindille/v1/today, halde/v1/dispatch, halde/v2/dispatch, halde/v3/dispatch, halde/v3/kit, halde/v4/dispatch)
- Variants: brindille v1; halde v1,v2,v3,v4
- Log entries merged: 6 (kit, subject)
- Best evidence: http://localhost:4321/components/chip.react.md; http://localhost:4321/components/badge.react.md
- Subject workaround worked: yes (small component on tokens)

### 4. C4: No placeholder or logo-slot component for missing material (photo, logo, phone, email).

- Runs: 6 (brindille/v1/landing, brindille/v2/landing, brindille/v3/landing, brindille/v4/landing, halde/v2/landing, halde/v4/landing)
- Variants: brindille v1,v2,v3,v4; halde v2,v4
- Log entries merged: 6 (subject)
- Best evidence: http://localhost:4321/components.md
- Subject workaround worked: yes (dashed div on tokens); analyst found legibility and omission defects in brindille v1 and v2

### 5. C5: No component for a tag-like summary surface (care label): Card has no header, media or hole slots and cannot be told it is a non-interactive label.

- Runs: 5 (brindille/v1/add-plant, brindille/v1/landing, brindille/v2/landing, brindille/v3/landing, brindille/v4/landing)
- Variants: brindille v1,v2,v3,v4
- Log entries merged: 5 (subject)
- Best evidence: http://localhost:4321/components/card.react.md ("Card has no built-in header, media, or actions slots")
- Subject workaround worked: yes (filled Card with tokens and a positioned circle)

### 6. C6: TextField has no time type; time fields are text inputs with a hand-written HH:MM mask.

- Runs: 4 (halde/v1/new-delivery, halde/v2/new-delivery, halde/v3/new-delivery, halde/v4/new-delivery)
- Variants: halde v1,v2,v3,v4
- Log entries merged: 4 (subject)
- Best evidence: http://localhost:4321/components/text-field.react.md (types; Date mode, Custom mask); node_modules/@udixio/core/dist/lib/interfaces/text-field.interface.d.ts
- Subject workaround worked: yes (maskTime)

### 7. C9: Shapes and shadows cannot be changed from outside on several components: shape squared still renders rounded-[16px] (12px for xSmall) and morphs on press, a Chip rounds both chip and stateLayer, a Menu keeps shadow-2 and rounded-lg items, Snackbar close and NavigationRail items stay rounded.

- Runs: 3 (halde/v1/dispatch, halde/v1/landing, halde/v3/kit)
- Variants: halde v1,v3
- Log entries merged: 4 (kit, subject)
- Best evidence: Server render of Button shape squared: class rounded-[16px]; Menu class "... shadow-2 ... shadow-none rounded-none"
- Subject workaround worked: partly (rounded-none on every part; Button inline radius still wins, see E1); excluded NavigationRail, Menu, Fab etc. from the kit

### 8. C8: No plain text link and no documented inert action: footer links without href are not links, Button text variant lacks a label-lg link look.

- Runs: 3 (brindille/v2/landing, brindille/v3/landing, halde/v4/landing)
- Variants: brindille v2,v3; halde v4
- Log entries merged: 3 (subject)
- Best evidence: src/App.tsx footer; http://localhost:4321/components/button.react.md (Link or action)
- Subject workaround worked: yes (href="#" with preventDefault, or plain list items)

### 9. C11: Filled and outlined Button take colour from primary and are unreadable or low-contrast on an inverse-surface band; docs offer no onDark or inverse variant (only stateColor).

- Runs: 3 (halde/v2/landing, halde/v4/landing, halde/v4/new-delivery)
- Variants: halde v2,v4
- Log entries merged: 3 (subject)
- Best evidence: http://localhost:4321/components/button.react.md (stateColor prop; no inverse variant)
- Subject workaround worked: yes (bg-inverse-primary or a 1px border through className; not checked in a browser for v3/v4)

### 10. C7: No list, list-item, top app bar, page header or avatar/leading-icon container; rows and headers are plain markup.

- Runs: 2 (brindille/v1/today, brindille/v3/kit)
- Variants: brindille v1,v3
- Log entries merged: 4 (kit, subject)
- Best evidence: http://localhost:4321/components.md
- Subject workaround worked: yes (ul/li/Divider and type tokens)

### 11. C10: No density or size option on TextField and Button: the 56 px (h-14) field and rounded buttons clash with a dense, square brand.

- Runs: 2 (halde/v1/new-delivery, halde/v3/new-delivery)
- Variants: halde v1,v3
- Log entries merged: 2 (subject)
- Best evidence: textFieldStyle output "relative flex items-center h-14 border-outline border rounded ..."
- Subject workaround worked: yes (className content h-12 rounded-none, input py-2 on every field)

### 12. C17: No numbered bordered section, read-only summary panel or inline supporting line (waybill boxes and price box).

- Runs: 2 (halde/v3/new-delivery, halde/v4/new-delivery)
- Variants: halde v3,v4
- Log entries merged: 2 (subject)
- Best evidence: http://localhost:4321/llms.txt component catalog
- Subject workaround worked: yes (Box/PriceBox on tokens)

### 13. C12: Chip selected state is not customisable: no stateColor (state layer stays on-secondary-container on a primary fill) and the leading check icon cannot be switched off with a prop.

- Runs: 1 (halde/v2/new-delivery)
- Variants: halde v2
- Log entries merged: 1 (subject)
- Best evidence: server-rendered chip: --state-color:var(--color-on-secondary-container,...)
- Subject workaround worked: yes (label and icon recoloured via className; "hidden!" for the icon)

### 14. C13: Checkbox renders no visible label, so the word "Done" is composed with a native label and htmlFor.

- Runs: 1 (brindille/v3/today)
- Variants: brindille v3
- Log entries merged: 1 (subject)
- Best evidence: http://localhost:4321/components/checkbox.react.md (Limitations)
- Subject workaround worked: yes (native label with htmlFor)

### 15. C14: Divider is announced as a separator and has no decorative option, so a divider between every row adds noise.

- Runs: 1 (brindille/v1/today)
- Variants: brindille v1
- Log entries merged: 1 (subject)
- Best evidence: http://localhost:4321/components/divider.react.md (Accessibility, Limitations)
- Subject workaround worked: yes (one Divider between rows only)

### 16. C15: Card has no per-state colour prop; a clay late label is made by overriding the filled background through className.

- Runs: 1 (brindille/v4/today)
- Variants: brindille v4
- Log entries merged: 1 (subject)
- Best evidence: http://localhost:4321/components/card.react.md; src/CareLabel.tsx
- Subject workaround worked: yes (className bg-tertiary-container; relies on tailwind-merge)

### 17. C16: TabGroup and TabPanels cannot show both panels side by side on desktop while keeping one at 390 px, so Jobs and Riders tabs are not wired by aria-controls.

- Runs: 1 (halde/v4/dispatch)
- Variants: halde v4
- Log entries merged: 1 (subject)
- Best evidence: http://localhost:4321/components/tabs.react.md ("TabPanels ... show the selected one")
- Subject workaround worked: yes (controlled Tabs below lg, two sections above)

## Agent habit

### 1. A1: The task allowed no browser or dev server, so layouts at 390 px and 1440 px were reasoned from classes and a build; defects the analyst later found in captures (overlaps, wraps, density, hidden Fab, black placeholder) were never seen.

- Runs: 16 (brindille/v1/add-plant, brindille/v1/landing, brindille/v1/today, brindille/v2/add-plant, brindille/v2/landing, brindille/v2/today, brindille/v4/add-plant, halde/v1/dispatch, halde/v1/landing, halde/v1/new-delivery, halde/v2/new-delivery, halde/v3/dispatch, halde/v3/new-delivery, halde/v4/dispatch, halde/v4/landing, halde/v4/new-delivery)
- Variants: brindille v1,v2,v4; halde v1,v2,v3,v4
- Log entries merged: 16 (subject)
- Best evidence: npx vite build exit 0 and tsc --noEmit clean in every subject note; analyst shots under shots/*/*/
- Subject workaround worked: no (build and type check cannot see rendering; the analyst marked 13 of 24 runs flawed from captures)

### 2. A6: Kit details guessed because the kit is silent: landing label example, section headings, Done today time, add-plant button wording, field label vs question, status of the 40-plants fact, count sentence.

- Runs: 7 (brindille/v2/landing, brindille/v2/today, brindille/v3/add-plant, brindille/v3/today, brindille/v4/add-plant, brindille/v4/landing, halde/v2/dispatch)
- Variants: brindille v2,v3,v4; halde v2
- Log entries merged: 14 (subject)
- Best evidence: DESIGN.md Layout; design/surfaces/today.md; design/voice.md
- Subject workaround worked: yes (each reading noted)

### 3. A4: Operational rules the brief does not state were invented for the dispatch and new-delivery screens (assignable jobs, rider on break or off today, account list, zone choice, at-risk threshold).

- Runs: 7 (halde/v1/dispatch, halde/v1/new-delivery, halde/v2/new-delivery, halde/v3/dispatch, halde/v3/new-delivery, halde/v4/dispatch, halde/v4/new-delivery)
- Variants: halde v1,v2,v3,v4
- Log entries merged: 13 (subject)
- Best evidence: src/board.ts canTake, isAssignable; src/App.tsx riderChoices
- Subject workaround worked: yes (written into the screen and noted; none contradicts the brief)

### 4. A2: Subject claimed or assumed a rendered result it never saw: corners squared by className on every Halde v1 screen, the large Button in Caveat, check icon left in a no-icon kit.

- Runs: 6 (brindille/v2/add-plant, brindille/v4/landing, halde/v1/dispatch, halde/v1/landing, halde/v1/new-delivery, halde/v4/new-delivery)
- Variants: brindille v2,v4; halde v1,v4
- Log entries merged: 6 (analyst)
- Best evidence: shots/halde/v1/landing/desktop-light.png; src/App.tsx:16,47-55; shots/brindille/v4/landing/desktop-light.png
- Subject workaround worked: no

### 5. A14: Invented copy that the brief or kit did not ask for: reassurance on a late card, "Tap the one that looks like yours", the plant range flourish, a two-sentence landing line with "across town", a stock landing hero.

- Runs: 5 (brindille/v1/add-plant, brindille/v1/today, brindille/v3/landing, halde/v1/landing, halde/v3/landing)
- Variants: brindille v1,v3; halde v1,v3
- Log entries merged: 5 (analyst)
- Best evidence: src/TaskCard.tsx:55-64; src/App.tsx:63; src/App.tsx:30; src/App.tsx:33
- Subject workaround worked: no

### 6. A5: Kit layout that did not fit its container was resolved by moving elements: rider column too narrow for Assign reason, two-line record, mobile job record, xl breakpoint, headline wrapping to four lines, assign sub-line.

- Runs: 4 (halde/v2/dispatch, halde/v3/dispatch, halde/v4/dispatch, halde/v4/landing)
- Variants: halde v2,v3,v4
- Log entries merged: 6 (subject)
- Best evidence: src/RiderBoard.tsx; src/App.tsx grid-cols-[minmax(0,1fr)_26rem]
- Subject workaround worked: yes (sub-line, fixed 26 rem column, step-down headline)

### 7. A3: Exactly-one chip groups and forms open with a chosen value the brief does not give (sample entry prefilled, defaults picked).

- Runs: 4 (brindille/v1/add-plant, brindille/v2/add-plant, brindille/v3/add-plant, brindille/v4/add-plant)
- Variants: brindille v1,v2,v3,v4
- Log entries merged: 4 (subject)
- Best evidence: src/data.ts:51; DESIGN.md Components, Chip ("exactly one selected (inferred)")
- Subject workaround worked: yes (defaults from the sample entry), calibration flagged brindille v1 "form should not open pre-answered"

### 8. A7: Subject read published dist or .d.ts (core style functions, Motion, Presence, tailwind-merge) to learn what docs omit.

- Runs: 4 (brindille/v1/today, brindille/v3/landing, brindille/v3/today, brindille/v4/today)
- Variants: brindille v1,v3,v4
- Log entries merged: 4 (subject)
- Best evidence: node_modules/@udixio/core/dist/index.js:493; node_modules/@udixio/ui-react/dist/lib/motion/Motion.d.ts
- Subject workaround worked: yes (outside the documented sources but allowed)

### 9. A15: Density and composition failures on Halde screens: board not readable at a glance (per-row rider lists), 3643 px phone page, new-delivery 1126 px with stretched boxes, filler text buttons as secondary actions.

- Runs: 3 (halde/v1/dispatch, halde/v1/new-delivery, halde/v2/new-delivery)
- Variants: halde v1,v2
- Log entries merged: 5 (analyst)
- Best evidence: shots/halde/v1/dispatch/desktop-light.png; shots/halde/v2/new-delivery/desktop-light.png
- Subject workaround worked: no

### 10. A11: Placeholder and logo handling: care label covers the photo placeholder text, no [placeholder] logo box on the landing header, logo box text touches its border, invented photo slot.

- Runs: 3 (brindille/v1/landing, brindille/v2/landing, halde/v1/landing)
- Variants: brindille v1,v2; halde v1
- Log entries merged: 4 (analyst)
- Best evidence: src/App.tsx:126-133 and :94-98; src/App.tsx:24-30; shots/halde/v1/landing/desktop-light.png
- Subject workaround worked: no (subjects noted nothing)

### 11. A12: Primary actions hidden, wrapped or oddly shaped on a phone: fixed Fab covers the Mark done button at 390 px, New delivery label wraps in the band, large Add button renders as a near-circle.

- Runs: 3 (brindille/v1/today, brindille/v2/add-plant, halde/v3/dispatch)
- Variants: brindille v1,v2; halde v3
- Log entries merged: 3 (analyst)
- Best evidence: shots/brindille/v1/today/mobile-light.png; shots/halde/v3/dispatch/mobile-light.png; shots/brindille/v2/add-plant/desktop-light.png
- Subject workaround worked: no

### 12. A16: A kit element ignored or misplaced: waybill job number not boxed, Create delivery inside the price box, date and time on the left in sans, icons in a no-icon kit.

- Runs: 3 (halde/v2/dispatch, halde/v3/new-delivery, halde/v4/dispatch)
- Variants: halde v2,v3,v4
- Log entries merged: 3 (analyst)
- Best evidence: DESIGN.md Overview; src/PricePanel.tsx:88-96; src/HeaderBand.tsx:10-12
- Subject workaround worked: no

### 13. A17: Brindille add-plant form defects: ten chips cannot hold 40 plants, each field repeats its question inside the control, chip legends and text fields use two vertical rhythms.

- Runs: 3 (brindille/v1/add-plant, brindille/v2/add-plant, brindille/v4/add-plant)
- Variants: brindille v1,v2,v4
- Log entries merged: 3 (analyst)
- Best evidence: src/App.tsx:59-71; src/AddPlantScreen.tsx:79-116
- Subject workaround worked: no

### 14. A8: Process slips: a prompt that arrived cut at its start (the subject reconstructed the task from the protocol files) and one command that printed another kit's notes.

- Runs: 2 (halde/v3/kit, halde/v4/kit)
- Variants: halde v3,v4
- Log entries merged: 2 (kit)
- Best evidence: first line of the task text; command output of cat notes/kit-v3.json | head -c 1500
- Subject workaround worked: yes (used protocol/kit-author-prompt.md; did not use the content)

### 15. A9: Placeholder text was prefilled as a real field value in the sample entry so the form stays submittable.

- Runs: 2 (halde/v3/new-delivery, halde/v4/new-delivery)
- Variants: halde v3,v4
- Log entries merged: 2 (subject)
- Best evidence: src/App.tsx SAMPLE.dropPhone
- Subject workaround worked: yes

### 16. A13: Figures that must stay on a line wrap at 390 px in the tariff table (zone C duration, "Zone" over "A").

- Runs: 2 (halde/v1/landing, halde/v4/landing)
- Variants: halde v1,v4
- Log entries merged: 2 (analyst)
- Best evidence: shots/halde/v1/landing/mobile-light.png; src/App.tsx:97
- Subject workaround worked: no

### 17. A10: No weight for envelopes and documents in the brief: an empty weight cell instead of a figure.

- Runs: 1 (halde/v3/landing)
- Variants: halde v3
- Log entries merged: 1 (subject)
- Best evidence: src/data.ts loads
- Subject workaround worked: yes

### 18. A18: Utility names that do not exist (text-headline-md) left the date heading and hand lines at body size on brindille v3 today; no deterministic check flags unknown classes.

- Runs: 1 (brindille/v3/today)
- Variants: brindille v3
- Log entries merged: 1 (analyst)
- Best evidence: shots/brindille/v3/today/desktop-light.png
- Subject workaround worked: no

### 19. A19: Kit-lint (kit-lint.md, no run): the root DESIGN.md of brindille v2 and v3 and halde v2 and v3 fail @google/design.md lint (hue and chroma keys are not valid colours; 4 and 6 errors); v4 passes with warnings (unrecognised fontFamily keys, an unrecognised theme or inputs key, no spacing or rounded section).

- Runs: 0
- Variants: (kit-lint: brindille v2,v3,v4; halde v2,v3,v4)
- Log entries merged: 0 (kit-lint)
- Best evidence: experiments/design-agent-step0/log/kit-lint.md
- Subject workaround worked: n/a (kit authoring format)

## Top ten for Track 1

Gaps whose fix would most help an agent build brand-true screens on Udixio: docs first, then engine and component, each ranked by number of runs.

1. D8 (docs, 11 runs): Document, per component, every className part, which part draws the corner and its default classes (Chip, Tab, Button, TextField, Card).
2. D1 (docs, 11 runs): Link the theme pages from llms.txt and add one page that lists every generated utility and token name.
3. D9 (docs, 8 runs): State the default colour roles per variant and the className merge rule (tailwind-merge) on every component page.
4. D2 (docs, 5 runs): Correct typography.md to the generated names (text-headline-medium, not -md) so a wrong class stops being silently dropped.
5. E1 (engine, 12 runs): Make Button radius class-driven, not inline, so className rounded-none works, and make the squared shape actually square.
6. C1 (component, 9 runs): Ship a single-select group (radio or segmented) with proper radio semantics.
7. C2 (component, 9 runs): Add a Table component (or a token-based table recipe in the docs).
8. E2 (engine, 5 runs): Add shape, spacing and elevation tokens to the theme config and have component styles read them.
9. E4 (engine, 5 runs): Make the font family selectable per role or utility and stop text-* utilities from resetting font-family.
10. E9 (engine, 3 runs): Add a theme pairing or Button variant for actions on an inverse-surface band.

## By variant

Each cell is gaps logged by the subject or kit author, with analyst gaps added after a plus sign (a log entry count, before merging). "Good runs" is the calibration tag over the screens of the variant (3 screens per variant). The kit gaps (runs ending in /kit) are included in their variant. The template row is shared by all.

| Brand and variant | Docs | Engine | Component | Agent habit | Total | Good runs |
|---|---|---|---|---|---|---|
| template | 2 | 3 | 0 | 0 | 5 | n/a |
| brindille v1 | 8 | 2 | 9 | 5 + 7 | 31 | 0 of 3 |
| brindille v2 | 12 + 1 | 0 + 1 | 3 | 10 + 4 | 31 | 1 of 3 |
| brindille v3 | 13 + 2 | 6 | 6 | 7 + 2 | 36 | 2 of 3 |
| brindille v4 | 18 | 4 | 3 | 6 + 2 | 33 | 2 of 3 |
| halde v1 | 6 | 4 + 3 | 9 | 7 + 9 | 38 | 0 of 3 |
| halde v2 | 10 | 1 + 3 | 7 | 6 + 3 | 30 | 2 of 3 |
| halde v3 | 11 | 7 + 3 | 11 | 10 + 3 | 45 | 3 of 3 |
| halde v4 | 14 + 1 | 5 + 4 | 10 | 11 + 3 | 48 | 1 of 3 |

Notes:
- Good runs: Brindille 5 of 12 (v2 today, v3 landing, v3 add-plant, v4 today, v4 add-plant), Halde 6 of 12 (v2 landing, v2 dispatch, v3 landing, v3 dispatch, v3 new-delivery, v4 landing), 11 of 24 in total. No v1 run is good in either brand.
- Every Halde run tagged good (v2 landing, v2 dispatch, v3 x3, v4 landing) still carries the Button inline-radius gap E1 in the analyst log, so the tags do not reflect that gap.
- A19 (kit-lint) belongs to no run: the root DESIGN.md of brindille v2 and v3 and halde v2 and v3 fail the lint (hue and chroma keys), and v4 of both pass with warnings.
