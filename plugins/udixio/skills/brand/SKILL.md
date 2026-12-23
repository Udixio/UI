---
name: brand
description: Create or repair the brand kit of a Udixio project: theme.config.ts computed by the theme engine from the brand's main colour and the one colour that sets it apart, two typefaces at most with the type scale, a short DESIGN.md, design/components.md, and the brand's signature visual. Use when the user asks for a theme, colours, a palette, a typeface or fonts, a brand, an identity, a design system or a DESIGN.md, says the colours are not their brand's or that dark mode looks wrong, or when a page is about to be designed in a project that has no kit yet. Works in React, Angular and Svelte.
---

# The brand kit

The kit is the user's identity computed by the theme engine, not rebuilt by hand: the fewer values you type, the more the engine decides, in light and in dark. Talk to the user in their language and in plain words; files are in English.

## Start

Run `npx @udixio/design-check doctor` first, alone, and use the `run as:` line it prints for every command below (`npx @udixio/design-check` until it prints one). A refusal applies to one command, not to the shell: run each command again alone, from the project folder or with `--project <dir>`, with paths inside the project (no `..`, pipe, heredoc or inline interpreter), and edit files with the file tools. If no command can run at all, stop and tell the user before writing the kit: nothing in it could be checked. When `@udixio/theme` is missing, stop and point to `docs get-started/<framework>`. Read the docs before writing: `docs theme/introduction`, then `theme/configuration`, `theme/variants`, `theme/typography`, `theme/dark-mode`, and `theme/advanced/palettes` for its part "Harmonised or exact". When a kit exists, read it and change only what was asked.

## Ask

Only what is not known yet, in one message, each question with what you will assume if it is skipped:

- what they already have (a site, a logo, visuals): it is reproduced first, then improved;
- the main colour, then the one colour that sets them apart. Never a palette, never a third colour;
- a typeface, if they have one; sober or colourful, and how much the page moves, through a site they like or dislike.

With no identity, propose two or three really different directions (the two colours, the typeface, the temperament, why it suits their trade, the risk it carries), one recommended and one safe.

## theme.config.ts

In the engine's order, building the project and looking after each: (1) `sourceColor`, the main colour exactly as given; (2) the `tertiary` palette, the differentiating colour; (3) the `variant` and the contrast, chosen on purpose, with a comment saying why. Then stop: the engine derives the rest.

- **Harmonised or exact.** A colour given to a palette is harmonised by the variant: the right default. Make a palette exact only where the user's own value must show as it is (a logo, the signature), the way the docs page describes. Derive from the `Color` API; never type a hue or a chroma.
- **Every override has its reason** in a one-line comment, and the user is told: an exact value the engine does not reproduce, or a defect seen in a capture that the variant cannot fix. Preference is not a reason; several role overrides mean going back to the variant.
- Another colour the user gave gets a role proposed in everyday words. A hue that lives only in the brand's graphic is a custom palette, shown to the user before use.
- **Type.** Two families at most, faces this audience would call professional, loaded as the docs say for the framework. The type scale is a stance of the brand (size, weight and tracking of the display and headline roles). Every text style the pages need is defined in the theme.
- Dark mode is the theme's own: no switch, no script.

Run `theme` and answer each warning: fix it (following its `see` line to the docs page, when it has one), or accept it in `.udixio/design.json` with its reason. Then `look`, and read the captures in light and dark: the user's colours and typefaces are there.

## DESIGN.md and design/components.md

`DESIGN.md`, short (about 50 to 80 lines) and written for any page of this brand: the product, who decides and who uses, the claim, the temperament, the signature in the user's words, the observable rules that hold on every page, the reason for each theme choice, and a short "Motion" paragraph: how much moves, what never moves (forms, prices, legal text), the reason for the scheme. No value the theme already holds, no per-section composition, no rule that starves the identity. `design/components.md` lists the project's generic components, one line each, added as they are created.

## Motion

Read `docs <framework>/motion/tokens` and `docs <framework>/motion/presets` first. There is no motion config: the brand's motion is stored only where the package reads it, and nothing else is invented. (1) The scheme (`docs motion/glossary`, "scheme"): expressive, the default, whose fast spatial spring overshoots by about 9.5 %, or standard, whose spatial springs overshoot by about 0.15 %. `data-motion-scheme="standard"` on the root element selects standard for the runtime, so for the motions you define, and for the stylesheet; `defineTokens({ scheme })` is independent and sets only the values you read in TypeScript: set both when you use both. (2) The brand's own named motions, defined once with `defineMotion` in one module that runs before any element uses them, and attached by name in the sections: the presets and the distance and stagger tokens are not calibrated, so a motion the brand shows on every page is its own, with its own distances. (3) `--udx-motion-scale` stays at its default unless the user's examples call for slower or faster motion everywhere: it multiplies durations and delays, never distances, the pages do not present it as a brand setting, and it must stay 0 under reduced motion (`probe --motion` reports no `reduced-motion`). What the brand needs beyond these is a motion proposal (`motion` skill).

## Signature

The one visual idea that belongs to this brand, built alone before any page depends on it: at its real place and scale at every width, in the shape the user agreed to, with the theme's brand palettes at the strength the identity calls for, and with its motion (the `motion` skill; its mechanism is the signature's `Motion` line of `plan.md`, or is told to the user first when there is no plan). It has defined forms and finished edges: blurred spots, glows and orbs are a template background, not a brand's graphic. It leaves a stable zone for text. Judge it on `shot` captures and `probe --motion`, against the user's reference when there is one, until you would defend it as a studio's work; then show the user the first-screen stills (1440, 1280, 1024 and 390 wide) and wait for their yes (`design` skill, step 4).

## Report

At most ten lines: the two colours, what the theme computed from them, each override and why, the typefaces. Call a colour "exact" only when a generated token equals the value they gave; otherwise name the role that carries it and say it is very close. Then a line `Docs gaps:` with what you had to guess or read elsewhere, or `none`.
