## Decision 1 — scroll affordance: (c) edge fade plus scroll buttons, automatic

**Choice.** Add both, driven by one core controller, and keep `scrollable` as the opt-in.

**Why.** A fade alone satisfies the "hidden content" hint but leaves mouse users with no way to scroll horizontally. Buttons alone give no hint on touch. Material 3 relies on a peeking tab, which only helps touch users and depends on label widths.

**Behaviour.**

- **Controller:** a new `createTabsScrollController({ root, viewport })` in `packages/core/src/lib/dom/tabs.ts` observes scroll and resize, and sets `data-overflow-start` / `data-overflow-end` on the root. It uses logical sides, so RTL works by normalising `scrollLeft` by direction.
- **Fade:** a Tailwind v4 `@utility` applies a 32px `mask-image` gradient on each side that overflows. A mask needs no colour token, since Tabs has no background.
- **Buttons:** a standard `IconButton` chevron, hidden on `pointer: coarse`, appears only on the overflowing side. It sits outside the tablist's tab order (`tabindex=-1`, `aria-hidden`), because arrow keys already reach every tab. A click scrolls by 80% of the viewport width.
- **Reduced motion:** scrolling uses `behavior: 'auto'` when `motionPolicy.reduced` is set, otherwise `'smooth'`.
- **Shared centring:** move the selected-tab centring into the same controller. It currently lives only in the React adapter's `handleOnTabSelected`.
- **DOM change:** the `role="tablist"` element becomes an inner scrolling viewport so the buttons can sit beside it. This adds elements `viewport`, `scrollButtonStart` and `scrollButtonEnd` to the interface.

**Public API.** `scrollable` keeps its name and its default of `false`. No new prop: the fade and buttons come with `scrollable` and only show on real overflow, so they cost nothing when the row fits.

**Out of scope.** Auto-enabling `scrollable` on overflow (it changes the layout of existing pages), a `scrollButtons` prop, vertical tabs, an overflow menu, and Chips (same pattern in `Chips.tsx`, to follow later).

**Docs.** Tell design agents to use `scrollable` below the breakpoint instead of pill buttons.

**Tests.**

- **Unit:** attribute states at start, middle and end, with no overflow, and in RTL; the reduced-motion scroll behaviour.
- **Browser:** at 600px wide, the end button and fade are visible; a click reveals the next tabs and the start side appears; a resize to fit removes both; the selected tab is centred in all three adapters.

## Decision 2 — panel enter: shared-axis X

**Choice.** Replace the full-width slide with a 30px slide and a fade-through, and play the outgoing panel too.

**Why.** A fixed distance makes the speed independent of panel width, which removes the 9,000 px/s peak. An instant-hide followed by a fade-in would flash.

**Behaviour.**

- **Outgoing:** opacity 1 to 0 and translate 0 to `-direction * 30px`, on `{ duration: 'duration.short2', easing: 'easing.standardAccelerate' }`. It is `inert`, and removed at the end.
- **Incoming:** translate `direction * 30px` to 0 on `spring.default.spatial`, and opacity 0 to 1 on `spring.default.effects`, started when the exit ends. This is sequential, so the panels never overlap and the height never doubles.
- **Interruption:** a new selection mid-exit cancels the exit and enters the latest panel.
- **Reduced motion:** instant swap, as today.
- **Easing:** `easing.standardAccelerate`, not `easing.emphasizedAccelerate`. The motion package's curves are `linear`, `standard`, `standardAccelerate` and `standardDecelerate`: there is no `emphasized*` curve to name. The exit only needs an accelerating curve over a short distance, which `standardAccelerate` gives.

**Public API.** No component prop changes. In core, add `animateTabPanelExit` and rename nothing. The 30px lives as one named constant in `tabs.ts`. Each adapter's `TabPanels` must keep the outgoing panel mounted until the exit handle finishes.

**Tests.**

- **Unit:** the keyframes use 30px and the right sign of `direction`; `direction === 0` and reduced motion give no animation; cancelling releases the styles.
- **Browser:** peak translate speed stays under a threshold on a 1400px panel; the two panels are never both above 0 opacity; rapid A→B→C ends with only C visible; parity across React, Angular and Svelte.

One thing for the maintainer: `CLAUDE.md` asks that the engine and mechanism be confirmed before replacing an animation. This stays on `animateStyle` as a plain tween and spring, but the added exit phase is new and worth a yes.
