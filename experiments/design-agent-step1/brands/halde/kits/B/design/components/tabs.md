# Tabs

`import { Tab, Tabs, TabGroup, TabPanels, TabPanel } from '@udixio/ui-react';`

## Library
Tabs organise content across views. `Tabs` takes only `Tab` children; variants `primary` (icon above label) and `secondary` (icon beside).
- `selectedTab`/`onSelectedTabChange` (controlled) or `defaultSelectedTab` (default 0).
- Wrap `Tabs` and `TabPanels` in a `TabGroup` to link them; do not also pass `selectedTab` to `Tabs` then.
- `role="tablist"`, a shared sliding indicator; arrows, Home and End move the selection. Tab `disabled` is supported.
- Horizontal only; `scrollable` for long lists.

## In Halde
When to use
- The board on a phone, where the courier list and the delivery list cannot sit side by side: "Courses" and "Coursiers".
- Switching between views of the same data (today, tomorrow).
When not to use
- Navigation between pages (use links). Steps of a form. Filtering (use `Chip`).
Variant
- `secondary`: label only or beside an icon, thin indicator, compact in height for a dense screen.
How this brand customises it
- Two to four tabs, one-word French labels, no count on a tab (put it in the heading of the panel).
- Use `TabGroup` with `TabPanels` so the tab and its content stay linked.
Must keep
- The roving keyboard behaviour, the selected indicator, and the `aria-selected` state.
