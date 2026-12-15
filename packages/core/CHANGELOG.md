# 1.0.0 (2026-12-15)

### 🚀 Features

- **core:** the indeterminate indicators pulse under reduced motion ([7c7b1a21](https://github.com/Udixio/UI/commit/7c7b1a21))
- **core:** state layer reserves the border radius of its trigger ([4f138c68](https://github.com/Udixio/UI/commit/4f138c68))
- **core:** the navigation rail reserves the bounds it animates ([ac9ca508](https://github.com/Udixio/UI/commit/ac9ca508))
- **core:** the tooltip reserves the channels it animates ([0c1a18f5](https://github.com/Udixio/UI/commit/0c1a18f5))
- **core:** the side sheet reserves the channels it animates ([213a380e](https://github.com/Udixio/UI/commit/213a380e))
- **core:** the search results reserve the channels they animate ([d0ebd2e0](https://github.com/Udixio/UI/commit/d0ebd2e0))
- **core:** the fab menu reserves the channels its actions and trigger animate ([064b17c6](https://github.com/Udixio/UI/commit/064b17c6))
- **core:** the tab panels reserve the channels they animate ([6387f3ef](https://github.com/Udixio/UI/commit/6387f3ef))
- **core,ui-react,ui-angular,ui-svelte:** shared-axis motion for tab panels ([3cd11d6a](https://github.com/Udixio/UI/commit/3cd11d6a))
- **core,tailwind,ui-react,ui-angular,ui-svelte:** scroll affordance for scrollable tabs ([0948b5f4](https://github.com/Udixio/UI/commit/0948b5f4))
- **core:** each shared controller reserves the kinds it animates on the component's element ([f7ca4b5f](https://github.com/Udixio/UI/commit/f7ca4b5f))
- **menu:** open and close the submenu and context menu on the M3 menu motion ([7ff3e931](https://github.com/Udixio/UI/commit/7ff3e931))
- ⚠️  **badge:** drive badge visibility with @udixio/motion ([bfb735e1](https://github.com/Udixio/UI/commit/bfb735e1))
- **ui:** apply the shared reduced-motion policy to switch, slider, progress and search ([fcc1e0ef](https://github.com/Udixio/UI/commit/fcc1e0ef))
- **menu:** add nested action menus and refine context menu ([e509afc1](https://github.com/Udixio/UI/commit/e509afc1))
- **split-button:** add Material 3 SplitButton ([f73baa69](https://github.com/Udixio/UI/commit/f73baa69))
- **ui:** add material toolbar ([f9232931](https://github.com/Udixio/UI/commit/f9232931))
- **ui-svelte:** add Fab ([22e31fb5](https://github.com/Udixio/UI/commit/22e31fb5))
- **core:** add mergeClassNames to compose className values in order ([1645093c](https://github.com/Udixio/UI/commit/1645093c))
- **core:** accept a static per-element object as className ([f4991e07](https://github.com/Udixio/UI/commit/f4991e07))
- **badge:** animate showing and hiding with anime.js ([347c5973](https://github.com/Udixio/UI/commit/347c5973))
- ⚠️  **badge:** deliver the Angular badge as a directive, and put it on rail items ([8d89131c](https://github.com/Udixio/UI/commit/8d89131c))
- **badge:** add the Material 3 badge to both frameworks ([0e241b3b](https://github.com/Udixio/UI/commit/0e241b3b))
- ⚠️  **doc:** give each component one description, from its shared contract ([37c1b5a7](https://github.com/Udixio/UI/commit/37c1b5a7))
- **core:** add a shared tooltip trigger controller ([f6ddcc36](https://github.com/Udixio/UI/commit/f6ddcc36))
- **button:** add support for `hasHref` to adjust display style based on link presence ([6a08df79](https://github.com/Udixio/UI/commit/6a08df79))
- **search:** add cross-framework Search component ([1a8b15a4](https://github.com/Udixio/UI/commit/1a8b15a4))
- **fab:** name the icon in a tooltip by default while compact ([18e7d702](https://github.com/Udixio/UI/commit/18e7d702))
- ⚠️  **fab:** restore the extended label transition and realign the sizes ([2884e56e](https://github.com/Udixio/UI/commit/2884e56e))
- **icon-button:** restore accessible default tooltips ([9bfe6917](https://github.com/Udixio/UI/commit/9bfe6917))

### 🩹 Fixes

- ⚠️  **core:** core no longer depends on React ([7905742f](https://github.com/Udixio/UI/commit/7905742f))
- **ci:** run the tests of core, ui-react, theme and tailwind ([b6ffd63f](https://github.com/Udixio/UI/commit/b6ffd63f))
- **motion:** importing the preset specs registers no preset ([999c4c28](https://github.com/Udixio/UI/commit/999c4c28))
- **core:** the policy spec passes the start option the controller requires ([71b71c19](https://github.com/Udixio/UI/commit/71b71c19))
- **core:** a stale close no longer sets the snackbar's height ([36254315](https://github.com/Udixio/UI/commit/36254315))
- **core:** the state layer reserves its trigger's radius only while it has a shape ([97cdc2e9](https://github.com/Udixio/UI/commit/97cdc2e9))
- **core:** the tab panels hold one presence per panel ([1b943bc6](https://github.com/Udixio/UI/commit/1b943bc6))
- **core:** the badge honours the reduced-motion policy, as menu and snackbar do ([bef7f1fb](https://github.com/Udixio/UI/commit/bef7f1fb))
- **menu:** a context menu closes on a scroll only when its trigger moved ([c49b31ac](https://github.com/Udixio/UI/commit/c49b31ac))
- **core:** read a tab row's overflow where the row stops, not where a centring aims ([2bcbee4a](https://github.com/Udixio/UI/commit/2bcbee4a))
- **core,tailwind:** keep tab overflow, centring and panel motion correct ([5e7ae30a](https://github.com/Udixio/UI/commit/5e7ae30a))
- **core:** close a navigation rail item's gap with its label when the rail collapses ([ad0468fa](https://github.com/Udixio/UI/commit/ad0468fa))
- **core:** give the smallest icon button a 48 x 48 touch target ([24879875](https://github.com/Udixio/UI/commit/24879875))
- **core:** let tabs show the surface they sit on ([98b5e5c2](https://github.com/Udixio/UI/commit/98b5e5c2))
- **core:** let the side sheet and snackbar close labels be set ([d320fce6](https://github.com/Udixio/UI/commit/d320fce6))
- **core:** draw focus outlines in the secondary colour ([00d3e4b4](https://github.com/Udixio/UI/commit/00d3e4b4))
- **core:** keep each navigation rail label on the type scale of its axis ([e950aee3](https://github.com/Udixio/UI/commit/e950aee3))
- **core:** keep the navigation rail items at their content width through a collapse ([ab4fd53c](https://github.com/Udixio/UI/commit/ab4fd53c))
- **core:** scale the inline component transitions by the motion scale ([16624f11](https://github.com/Udixio/UI/commit/16624f11))
- **core:** document the give-back of the circular loops' kept frames ([64276b60](https://github.com/Udixio/UI/commit/64276b60))
- **core:** menu-motion gives its properties back at the end of an open ([2d85a9c5](https://github.com/Udixio/UI/commit/2d85a9c5))
- **core:** make the animated-style test helpers exact ([00deb7e9](https://github.com/Udixio/UI/commit/00deb7e9))
- **core, ui-react, ui-angular, ui-svelte:** a closed side sheet stays hidden whatever width class its panel carries ([acf80542](https://github.com/Udixio/UI/commit/acf80542))
- **core, ui-react, ui-angular, ui-svelte:** the checkbox draws its state from the native input ([f985e284](https://github.com/Udixio/UI/commit/f985e284))
- **fab-menu:** move focus into the menu only when the trigger opens it ([7b32a2fa](https://github.com/Udixio/UI/commit/7b32a2fa))
- **navigation-rail:** the rail's width animates on its spring instead of jumping to 220 px ([11c49ac9](https://github.com/Udixio/UI/commit/11c49ac9))
- **snackbar:** the close icon takes the inverse tokens of the current scheme ([51fb32d9](https://github.com/Udixio/UI/commit/51fb32d9))
- the workspace defines the motion checks flag where it resolves the motion sources ([2897f609](https://github.com/Udixio/UI/commit/2897f609))
- **core:** a nested menu handles its own keys ([b6c90fe2](https://github.com/Udixio/UI/commit/b6c90fe2))
- **core:** the chip, chips, menu item and date picker day draw their focus outline ([1fcfca11](https://github.com/Udixio/UI/commit/1fcfca11))
- **core:** the focus outline of a tab is drawn ([e3e03640](https://github.com/Udixio/UI/commit/e3e03640))
- **core:** the focus outline of a button, icon button, switch, card and fab is drawn ([3720f2d3](https://github.com/Udixio/UI/commit/3720f2d3))
- **core:** a side sheet closes on the effects spring, and rail labels fade on it ([1ae6e56d](https://github.com/Udixio/UI/commit/1ae6e56d))
- **core:** a Fab label and a navigation rail label collapse on the effects spring of their speed ([366c30cf](https://github.com/Udixio/UI/commit/366c30cf))
- **core:** the floating text field label keeps transitioning its translate ([1609f3fc](https://github.com/Udixio/UI/commit/1609f3fc))
- **core:** a search surface opened without a layout box has no inline height, as an animation leaves it ([770a3772](https://github.com/Udixio/UI/commit/770a3772))
- **core:** search does not animate an instance that is not rendered; closing settles on the effects spring ([4201880f](https://github.com/Udixio/UI/commit/4201880f))
- **core:** a navigation rail label keeps its content height while it collapses ([f07fd6db](https://github.com/Udixio/UI/commit/f07fd6db))
- **core:** keep the badge motion spec typed after the split option ([0ca64aca](https://github.com/Udixio/UI/commit/0ca64aca))
- **release:** strip development condition from published exports ([ff7ef462](https://github.com/Udixio/UI/commit/ff7ef462))
- **checkbox:** compact layout footprint ([12fc9ef0](https://github.com/Udixio/UI/commit/12fc9ef0))
- **ui:** align search with material dimensions ([aee66244](https://github.com/Udixio/UI/commit/aee66244))
- **core:** iterate classList via Array.from so ui-angular compiles ([5d24f18f](https://github.com/Udixio/UI/commit/5d24f18f))
- **anchor-positioner:** mirror only island theme scopes, and follow their changes ([d8d15489](https://github.com/Udixio/UI/commit/d8d15489))
- ⚠️  **tooltip:** let a closed surface pass pointers, inherit the anchor's theme, and follow the M3 tokens ([d18d8864](https://github.com/Udixio/UI/commit/d18d8864))
- **badge:** give the Angular string-form classes a target ([efc55a0c](https://github.com/Udixio/UI/commit/efc55a0c))
- **badge:** announce the description as live-region content, not a name ([4db7e989](https://github.com/Udixio/UI/commit/4db7e989))
- **badge:** stop clamping the label, and anchor the examples to icons ([fc758c92](https://github.com/Udixio/UI/commit/fc758c92))
- ⚠️  **chip:** give Angular the selection transition React always had ([1c08bdb6](https://github.com/Udixio/UI/commit/1c08bdb6))
- ⚠️  **state-layer:** let the colour prop win, and stop failing silently ([b876b659](https://github.com/Udixio/UI/commit/b876b659))
- **core:** measure the layout viewport in the anchor fallback ([19ada95c](https://github.com/Udixio/UI/commit/19ada95c))
- **core:** make the anchor fallback place corners where position-area does ([c52f7ade](https://github.com/Udixio/UI/commit/c52f7ade))
- **tooltip:** align rich tooltip action labels with the supporting text ([656511aa](https://github.com/Udixio/UI/commit/656511aa))
- **core:** claim tooltip visibility on a controlled open ([b9fe7b62](https://github.com/Udixio/UI/commit/b9fe7b62))
- **search:** align contained results and dismissal ([ccc7c2de](https://github.com/Udixio/UI/commit/ccc7c2de))
- **fab-menu:** restore synchronized trigger motion ([ff2566b7](https://github.com/Udixio/UI/commit/ff2566b7))
- **button:** keep flex display for links ([73e7f252](https://github.com/Udixio/UI/commit/73e7f252))
- **theme:** synchronize dynamic palette overrides ([3072edb1](https://github.com/Udixio/UI/commit/3072edb1))
- **chip:** apply Material label-large typography to the chip label ([03834784](https://github.com/Udixio/UI/commit/03834784))
- **ui-react:** make RequiredNullable actually keep undefined ([7c02d63f](https://github.com/Udixio/UI/commit/7c02d63f))
- **core:** make the spec tsconfig match how vitest resolves ([911092e1](https://github.com/Udixio/UI/commit/911092e1))
- **core:** keep style prop types instead of widening them to any ([8a4d2735](https://github.com/Udixio/UI/commit/8a4d2735))
- **tooltip:** restore Material interaction and motion ([090d4eb6](https://github.com/Udixio/UI/commit/090d4eb6))
- **text-field:** align outlined label with leading icon ([0dc1fb1d](https://github.com/Udixio/UI/commit/0dc1fb1d))

### ⚠️  Breaking Changes

- **core:** core no longer depends on React  ([7905742f](https://github.com/Udixio/UI/commit/7905742f))
  `ReactProps` is no longer exported by @udixio/core;
  import it from @udixio/ui-react.
- **badge:** drive badge visibility with @udixio/motion  ([bfb735e1](https://github.com/Udixio/UI/commit/bfb735e1))
  BadgeProps.transition devient motion ; udxBadgeTransition devient udxBadgeMotion
- **tooltip:** let a closed surface pass pointers, inherit the anchor's theme, and follow the M3 tokens  ([d18d8864](https://github.com/Udixio/UI/commit/d18d8864))
- **badge:** deliver the Angular badge as a directive, and put it on rail items  ([8d89131c](https://github.com/Udixio/UI/commit/8d89131c))
  `udx-badge` is removed in favour of `[udxBadge]`.
- **doc:** give each component one description, from its shared contract  ([37c1b5a7](https://github.com/Udixio/UI/commit/37c1b5a7))
  generated API documents move `description` from each
  framework payload to the document root, and require schemaVersion 4.
- **chip:** give Angular the selection transition React always had  ([1c08bdb6](https://github.com/Udixio/UI/commit/1c08bdb6))
  `StateLayer` no longer accepts `style` in
  @udixio/ui-react; pass `transitionDuration` for the case it served.
- **state-layer:** let the colour prop win, and stop failing silently  ([b876b659](https://github.com/Udixio/UI/commit/b876b659))
  `StateLayer` no longer accepts `children` in
  @udixio/ui-react. Components restyling a Button's surface must declare
  `stateColor`; the `--default-color` CSS variable is no longer read.
- **fab:** restore the extended label transition and realign the sizes  ([2884e56e](https://github.com/Udixio/UI/commit/2884e56e))
  every fab size changes. `small` goes from 40 to 56, `medium`
  from 56 to 80, `large` keeps 96 but its corner grows from 16 to 20 on
  `medium`. Layouts that assumed the previous dimensions need to be revisited.

### 🧱 Updated Dependencies

- Updated @udixio/motion to 1.0.0

### ❤️ Thank You

- Claude
- Claude Fable 5.2
- Claude Haiku 5.5
- Claude Opus 5
- Claude Opus 5.5
- Joël VIGREUX

## 0.2.2-next.17 (2026-10-25)

### 🩹 Fixes

- **release:** strip development condition from published exports ([ff7ef462](https://github.com/Udixio/UI/commit/ff7ef462))

### ❤️ Thank You

- Claude Opus 5.5
- Joël VIGREUX

## 0.2.2-next.16 (2026-10-23)

### 🩹 Fixes

- **checkbox:** compact layout footprint ([12fc9ef0](https://github.com/Udixio/UI/commit/12fc9ef0))

### ❤️ Thank You

- Joël VIGREUX

## 0.2.2-next.15 (2026-10-08)

This was a version bump only for @udixio/core to align it with other projects, there were no code changes.

## 0.2.2-next.14 (2026-10-08)

### 🚀 Features

- **menu:** add nested action menus and refine context menu ([e509afc1](https://github.com/Udixio/UI/commit/e509afc1))

### ❤️ Thank You

- Joël VIGREUX

## 0.2.2-next.12 (2026-09-25)

This was a version bump only for @udixio/core to align it with other projects, there were no code changes.

## 0.2.2-next.11 (2026-09-23)

### 🚀 Features

- **ui:** add material toolbar ([f9232931](https://github.com/Udixio/UI/commit/f9232931))

### 🩹 Fixes

- **ui:** align search with material dimensions ([aee66244](https://github.com/Udixio/UI/commit/aee66244))

### ❤️ Thank You

- Joël VIGREUX

## 0.2.2-next.9 (2026-09-18)

This was a version bump only for @udixio/core to align it with other projects, there were no code changes.

## 0.2.2-next.8 (2026-09-17)

### 🚀 Features

- **core:** add mergeClassNames to compose className values in order ([1645093c](https://github.com/Udixio/UI/commit/1645093c))
- **core:** accept a static per-element object as className ([f4991e07](https://github.com/Udixio/UI/commit/f4991e07))

### ❤️ Thank You

- Claude Opus 5
- Joël VIGREUX

## 0.2.2-next.6 (2026-08-28)

### 🩹 Fixes

- **search:** align contained results and dismissal ([ccc7c2de](https://github.com/Udixio/UI/commit/ccc7c2de))

### ❤️ Thank You

- Joël VIGREUX

## 0.2.2-next.5 (2026-08-27)

### 🩹 Fixes

- **fab-menu:** restore synchronized trigger motion ([ff2566b7](https://github.com/Udixio/UI/commit/ff2566b7))

### ❤️ Thank You

- Joël VIGREUX

## 0.2.2-next.4 (2026-08-26)

### 🩹 Fixes

- **button:** keep flex display for links ([73e7f252](https://github.com/Udixio/UI/commit/73e7f252))

### ❤️ Thank You

- Joël VIGREUX

## 0.2.2-next.3 (2026-08-24)

### 🚀 Features

- **button:** add support for `hasHref` to adjust display style based on link presence ([6a08df79](https://github.com/Udixio/UI/commit/6a08df79))
- **search:** add cross-framework Search component ([1a8b15a4](https://github.com/Udixio/UI/commit/1a8b15a4))

### 🩹 Fixes

- **theme:** synchronize dynamic palette overrides ([3072edb1](https://github.com/Udixio/UI/commit/3072edb1))

### ❤️ Thank You

- Joël VIGREUX

## 0.2.2-next.1 (2026-08-16)

This was a version bump only for @udixio/core to align it with other projects, there were no code changes.

## 0.2.2-next.0 (2026-08-13)

### 🚀 Features

- **icon-button:** restore accessible default tooltips ([9bfe6917](https://github.com/Udixio/UI/commit/9bfe6917))

### 🩹 Fixes

- **tooltip:** restore Material interaction and motion ([090d4eb6](https://github.com/Udixio/UI/commit/090d4eb6))
- **text-field:** align outlined label with leading icon ([0dc1fb1d](https://github.com/Udixio/UI/commit/0dc1fb1d))

### ❤️ Thank You

- Joël VIGREUX

## 0.2.1 (2026-08-11)

### 🩹 Fixes

- **release:** add repository field so provenance verification passes ([60834f4d](https://github.com/Udixio/UI/commit/60834f4d))

### ❤️ Thank You

- Claude Sonnet 5
- Joël VIGREUX

## 0.2.0 (2026-08-11)

This was a version bump only for @udixio/core to align it with other projects, there were no code changes.

## 0.1.1 (2026-08-10)

### 🩹 Fixes

- **release:** make @udixio/core and @udixio/ui-angular publishable ([95a1af3a](https://github.com/Udixio/UI/commit/95a1af3a))

### ❤️ Thank You

- Claude Sonnet 5
- Joël VIGREUX

## 0.1.0 (2026-08-10)

### 🚀 Features

- **carousel:** add the Angular adapter ([002f1796](https://github.com/Udixio/UI/commit/002f1796))
- **components:** add remaining parity updates ([10f69d94](https://github.com/Udixio/UI/commit/10f69d94))
- **menu:** finalize cross-framework menu family ([7a8a70ad](https://github.com/Udixio/UI/commit/7a8a70ad))
- **ui:** finalize Chip and Chips parity ([1e51414b](https://github.com/Udixio/UI/commit/1e51414b))
- **checkbox:** complete multi-framework component ([67a3e5ae](https://github.com/Udixio/UI/commit/67a3e5ae))
- **core:** add shared CustomScroll DOM controller ([60d456ab](https://github.com/Udixio/UI/commit/60d456ab))
- ⚠️  **card:** stabilize cross-framework API ([6f40ca1d](https://github.com/Udixio/UI/commit/6f40ca1d))
- ⚠️  **icon-button,fab,fab-menu:** stabilize cross-framework API ([e387c06c](https://github.com/Udixio/UI/commit/e387c06c))
- ⚠️  **button:** stabilize cross-framework API ([32434571](https://github.com/Udixio/UI/commit/32434571))
- standardize multiframework API documentation ([558fc406](https://github.com/Udixio/UI/commit/558fc406))
- unify multi-framework docs and component states ([5348bfcf](https://github.com/Udixio/UI/commit/5348bfcf))
- **ui-angular:** minimal Button consuming @udixio/core ([d4064b8e](https://github.com/Udixio/UI/commit/d4064b8e))

### 🩹 Fixes

- **date-picker:** redesign DatePicker, add Angular adapter, share Icon interface ([17e6aa91](https://github.com/Udixio/UI/commit/17e6aa91))
- **text-field:** redesign TextField, add Angular adapter, add extensible mask prop ([801799ef](https://github.com/Udixio/UI/commit/801799ef))
- **tooltip:** redesign Tooltip/AnchorPositioner, add Angular adapter, drop motion/react ([d0e708c6](https://github.com/Udixio/UI/commit/d0e708c6))
- **switch:** redesign Switch, add Angular adapter, Anime.js tween thumb animation ([17c45a32](https://github.com/Udixio/UI/commit/17c45a32))
- **tabs:** redesign Tab family, add Angular adapter, shared Motion animation ([a7cabe1c](https://github.com/Udixio/UI/commit/a7cabe1c))
- **side-sheet:** add Angular adapter, controlled open contract, shared Motion animation ([2f000266](https://github.com/Udixio/UI/commit/2f000266))
- **snackbar:** add Angular adapter, controlled open contract, shared Motion animation ([0fc0cf9c](https://github.com/Udixio/UI/commit/0fc0cf9c))
- **slider:** add Angular adapter, controlled contract, shared drag/animation ([1ba1dba4](https://github.com/Udixio/UI/commit/1ba1dba4))
- **navigation-rail:** stop labels flashing double before hydration ([5cc44676](https://github.com/Udixio/UI/commit/5cc44676))
- **navigation-rail:** build Angular parity, fix controlled/key/a11y defects, share Motion animation ([130eae26](https://github.com/Udixio/UI/commit/130eae26))
- **progress-indicator:** add Angular adapter, wire ARIA, fix animation defects ([07c82ad4](https://github.com/Udixio/UI/commit/07c82ad4))
- ⚠️  **carousel:** correct controlled index contract, add defaultIndex ([2b8dc418](https://github.com/Udixio/UI/commit/2b8dc418))
- **fab-menu:** restore motion and examples ([29aae7f4](https://github.com/Udixio/UI/commit/29aae7f4))
- **button:** finalize cross-framework component ([0d1ee417](https://github.com/Udixio/UI/commit/0d1ee417))
- restore ui-react public exports and move TextField interactive flags to states ([2a3577df](https://github.com/Udixio/UI/commit/2a3577df))

### 🔥 Performance

- ⚠️  **core:** single-pass Tailwind class merge engine ([1117857b](https://github.com/Udixio/UI/commit/1117857b))

### ⚠️  Breaking Changes

- **carousel:** correct controlled index contract, add defaultIndex  ([2b8dc418](https://github.com/Udixio/UI/commit/2b8dc418))
  `onChange` is renamed `onIndexChange`.
  Carousel had a double source of truth: the resolved selected index was
  always the internally scroll-driven `selectedItem`, and a controlled
  `index` prop only nudged scroll once (comparing `index !== selectedItem`)
  before scroll took back over. This violates docs/component-behavior.md
  §2 (a controlled value must be the single source of truth; interaction
  notifies without self-mutating) and diverges from the established
  value/defaultValue/onXChange convention used by Button/Checkbox/Chip/Menu.
  Fixed by wiring `index`/`defaultIndex`/`onIndexChange` through the shared
  `useControllableState` primitive, matching every other component family.
  `onChange` becomes `onIndexChange` per repo convention (React prefixes
  with `on`; Angular sync will use bare `indexChange`).
  Also fixed a real bug this surfaced: the DOM controller always started
  its spring at progress 0 regardless of the resolved initial index, so any
  nonzero `defaultIndex`/`index` was silently overwritten back to 0 right
  after mount. The controller is now seeded via `setProgress` at the
  resolved initial index instead of an implicit `update()` at 0.
  Component is @status beta (unreleased contract), so no deprecated alias.
  Updated the MDX overview examples and regenerated the API doc; also
  dropped a stale `marginPourcent` reference left over from its earlier
  removal. Added controlled/uncontrolled initial-selection tests.
  tsc clean (0 errors); ui-react 122/122, core unaffected.
- **core:** single-pass Tailwind class merge engine  ([1117857b](https://github.com/Udixio/UI/commit/1117857b))
  @udixio/core no longer exports useClassNames,
  createUseClassNames, or the lowercase classnames alias. Use classNames, or cx
  for conflict-free concatenation.
- **card:** stabilize cross-framework API  ([6f40ca1d](https://github.com/Udixio/UI/commit/6f40ca1d))
  `interactive` now renders `role="button"` with
  `tabindex="0"` instead of being a purely visual affordance. Consumers
  that supplied their own semantics with a nested control should move the
  destination to `href` on the card, or drop `interactive` on the
  container wrapping their own interactive element. No compatibility alias
  is provided.
- **icon-button,fab,fab-menu:** stabilize cross-framework API  ([e387c06c](https://github.com/Udixio/UI/commit/e387c06c))
  IconButton renames iconSelected to pressedIcon,
  activated to pressed, onToggle to onPressedChange, and replaces
  allowShapeTransformation with shapeFeedback; label and icon are now
  required, and semantic toggling requires the new toggleable prop. Fab
  and FabMenu now require label. FabMenu takes a declarative actions array
  instead of framework-specific children, and no longer accepts
  onOpenChange. Exported state types (IconButtonStates, FabMenuStates,
  Elements) are removed in favour of the interface members, and the
  IconButton state isActive is renamed isPressed.
- **button:** stabilize cross-framework API  ([32434571](https://github.com/Udixio/UI/commit/32434571))
  replace disableTextMargins and allowShapeTransformation with edgeAligned and shapeFeedback, require one React content source, and standardize pressed-state behavior without compatibility aliases.

### ❤️ Thank You

- Claude Opus 4.8
- Claude Sonnet 5
- Joël VIGREUX