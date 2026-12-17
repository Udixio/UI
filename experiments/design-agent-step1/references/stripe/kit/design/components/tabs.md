# Tabs

Udixio `Tabs` with `Tab`, and `TabGroup` / `TabPanels` / `TabPanel` to connect a list to panels (beta).

## When to use

- Switching between a few parallel views of the same subject (for example "Code" and "Sans code").
- Not for site navigation between pages (use links in the header) and not for more than five tabs.

## Variants and hierarchy

- `primary` (default): icon above the label, thick indicator; the main switcher of a section.
- `secondary`: icon beside the label, thin indicator; a switcher inside a card or a code sample (language tabs).
- `scrollable` when the labels do not fit (seven library languages).
- Wrap `Tabs` and `TabPanels` in one `TabGroup`; do not also pass `selectedTab` to `Tabs` then.

## Brand customisation

- Props: `defaultSelectedTab` or `selectedTab` + `onSelectedTabChange`; `Tab` takes `label` and optionally an icon.
- `className` parts: `tabs`, `indicator`.
- Motion is shared in core: the indicator slides and the panel enters on `@udixio/motion`; do not add another animation on top of it.

## Keep

- `role="tablist"`, roving tabindex, Arrow, Home and End keys.
- Tab labels short and parallel in form.
- Panels that contain real content on first load, not content that only exists after a click.
