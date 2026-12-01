# DESIGN.md lint (`@google/design.md@0.4.0`), Task 4 Step 5

Command: `npx -y @google/design.md@0.4.0 lint <file> --format json`, run on 2026-12-01 against each variant's root file.

## brindille/kits/v2/DESIGN.md: exit 1

- error: '…' is not a valid color. Expected a CSS color value (e.g., #ffffff, rgb(0 0 0), oklch(0.5 0.2 240)). — 4×: colors.tertiary.hue, colors.tertiary.chroma, colors.neutral.hue, colors.neutral.chroma
- warning: No '…' color defined. The agent will auto-generate key colors, reducing your control over the palette. — 1×: colors
- info: Design system defines 1 color, 2 typography scales. — 1×: (file)
- info: No '…' section defined. Layout spacing will fall back to agent defaults. — 1×: spacing
- info: No '…' section defined. Corner rounding will fall back to agent defaults. — 1×: rounded
- warning: unknown section name '…' in omitted key — 1×: omitted

Summary: {"errors":4,"warnings":2,"infos":3}

## brindille/kits/v3/DESIGN.md: exit 1

- error: '…' is not a valid color. Expected a CSS color value (e.g., #ffffff, rgb(0 0 0), oklch(0.5 0.2 240)). — 4×: colors.tertiary.hue, colors.tertiary.chroma, colors.neutral.hue, colors.neutral.chroma
- warning: No '…' color defined. The agent will auto-generate key colors, reducing your control over the palette. — 1×: colors
- info: Design system defines 1 color, 2 typography scales. — 1×: (file)
- info: No '…' section defined. Layout spacing will fall back to agent defaults. — 1×: spacing
- info: No '…' section defined. Corner rounding will fall back to agent defaults. — 1×: rounded
- warning: unknown section name '…' in omitted key — 1×: omitted

Summary: {"errors":4,"warnings":2,"infos":3}

## brindille/kits/v4/DESIGN.md: exit 0

- warning: '…' is not a recognized typography property. Valid properties: fontFamily, fontSize, fontWeight, lineHeight, letterSpacing, fontFeature, fontVariation. — 2×: typography.fontFamily.expressive, typography.fontFamily.neutral
- warning: No '…' color defined. The agent will auto-generate key colors, reducing your control over the palette. — 1×: colors
- info: Design system defines 78 colors, 16 typography scales. — 1×: (file)
- info: No '…' section defined. Layout spacing will fall back to agent defaults. — 1×: spacing
- info: No '…' section defined. Corner rounding will fall back to agent defaults. — 1×: rounded
- warning: "inputs" looks like a design-token map but is not a recognized schema key (colors, typography, spacing, rounded, components). It will be silently ignored by export commands. Rename it to a supported key or move its values under a recognized section. — 1×: inputs

Summary: {"errors":0,"warnings":4,"infos":3}

## halde/kits/v2/DESIGN.md: exit 1

- error: '…' is not a valid color. Expected a CSS color value (e.g., #ffffff, rgb(0 0 0), oklch(0.5 0.2 240)). — 6×: colors.neutral.hue, colors.neutral.chroma, colors.tertiary.hue, colors.tertiary.chroma, colors.error.hue, colors.error.chroma
- warning: No '…' color defined. The agent will auto-generate key colors, reducing your control over the palette. — 1×: colors
- info: Design system defines 1 color, 2 typography scales. — 1×: (file)
- info: No '…' section defined. Layout spacing will fall back to agent defaults. — 1×: spacing
- info: No '…' section defined. Corner rounding will fall back to agent defaults. — 1×: rounded

Summary: {"errors":6,"warnings":1,"infos":3}

## halde/kits/v3/DESIGN.md: exit 1

- error: '…' is not a valid color. Expected a CSS color value (e.g., #ffffff, rgb(0 0 0), oklch(0.5 0.2 240)). — 6×: colors.neutral.hue, colors.neutral.chroma, colors.tertiary.hue, colors.tertiary.chroma, colors.error.hue, colors.error.chroma
- warning: No '…' color defined. The agent will auto-generate key colors, reducing your control over the palette. — 1×: colors
- info: Design system defines 1 color, 2 typography scales. — 1×: (file)
- info: No '…' section defined. Layout spacing will fall back to agent defaults. — 1×: spacing
- info: No '…' section defined. Corner rounding will fall back to agent defaults. — 1×: rounded

Summary: {"errors":6,"warnings":1,"infos":3}

## halde/kits/v4/DESIGN.md: exit 0

- warning: '…' is not a recognized typography property. Valid properties: fontFamily, fontSize, fontWeight, lineHeight, letterSpacing, fontFeature, fontVariation. — 2×: typography.fontFamily.expressive, typography.fontFamily.neutral
- warning: No '…' color defined. The agent will auto-generate key colors, reducing your control over the palette. — 1×: colors
- info: Design system defines 78 colors, 16 typography scales. — 1×: (file)
- info: No '…' section defined. Layout spacing will fall back to agent defaults. — 1×: spacing
- info: No '…' section defined. Corner rounding will fall back to agent defaults. — 1×: rounded
- warning: "theme" looks like a design-token map but is not a recognized schema key (colors, typography, spacing, rounded, components). It will be silently ignored by export commands. Rename it to a supported key or move its values under a recognized section. — 1×: theme

Summary: {"errors":0,"warnings":4,"infos":3}

