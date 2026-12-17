# Tabs (Udixio, beta)

A tab list (`Tabs`, `Tab`) that can drive panels (`TabGroup`, `TabPanels`, `TabPanel`).

## When to use
- Alternative views of one subject: a CodeSnippet per platform, a feature comparison per plan on mobile.
- Not as the site's navigation (the header does that), not for a two-state setting (Switch), not for more than six tabs.

## Variants and hierarchy
- `secondary` (icon beside the label, a 2px indicator) is the brand's variant; `primary` (icon above) is not used.
- One tab list per section. The first tab is the most common case and is selected by default.

## Brand customisation
- Wrap `Tabs` and `TabPanels` in a `TabGroup`; the group owns the selection, so never also pass `selectedTab` to `Tabs`.
- `scrollable` when the labels do not fit a phone; labels stay short and in sentence case.
- `className` parts: `tabs`, `indicator`. The indicator is `primary`.
- A `Tab` with `href` is a link, for a tab list that navigates between real pages.
- Motion: the shared indicator slide and panel entry as shipped; no extra.

## Keep
- Inactive panels stay in the DOM with `hidden`, so their content is readable by crawlers and out of the accessibility tree; use `lazy` only for content that needs no indexing.
- Arrows, Home and End move between enabled tabs; a disabled tab is skipped.
- Horizontal only.
