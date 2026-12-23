# 6.0.0 (2026-12-15)

### 🚀 Features

- **ui-react:** the Motion gesture takes restoreFocus, as Angular's gesture does ([fd178043](https://github.com/Udixio/UI/commit/fd178043))
- **motion:** the presence takes flow, keep or release ([d930d1f7](https://github.com/Udixio/UI/commit/d930d1f7))
- ⚠️  **motion:** a loop plays from its motion alone, and its handle pauses it ([e0630a42](https://github.com/Udixio/UI/commit/e0630a42))
- **core,ui-react,ui-angular,ui-svelte:** shared-axis motion for tab panels ([3cd11d6a](https://github.com/Udixio/UI/commit/3cd11d6a))
- **core,tailwind,ui-react,ui-angular,ui-svelte:** scroll affordance for scrollable tabs ([0948b5f4](https://github.com/Udixio/UI/commit/0948b5f4))
- **ui-react:** Motion and useMotion take every trigger and the target ([36eec88c](https://github.com/Udixio/UI/commit/36eec88c))
- **ui-react:** Presence requests the motion engine when it mounts ([5f3c580e](https://github.com/Udixio/UI/commit/5f3c580e))
- **motion:** the new entry points leave a disappear motion at rest and say how to write it ([1b1a2a9e](https://github.com/Udixio/UI/commit/1b1a2a9e))
- **ui-react:** Motion takes presence, hover, press, scroll and triggers, and useMotion an object form ([38375fed](https://github.com/Udixio/UI/commit/38375fed))
- **ui-react:** <Motion as={X}> marks its wrapper none when X has no box to give: Tooltip, modal SideSheet, AnchorPositioner, ContextMenu ([16d348c4](https://github.com/Udixio/UI/commit/16d348c4))
- ⚠️  **ui:** getBinding() and getMotion() without a kind find what play() without a kind plays ([221770d7](https://github.com/Udixio/UI/commit/221770d7))
- **motion:** a swipe that flies out with focus inside moves it to the next neighbour with the same gesture ([b8a769f0](https://github.com/Udixio/UI/commit/b8a769f0))
- ⚠️  **ui-react:** a step of a sequence is <Motion step>, and useMotionSequence().play() returns the choreography's handle ([c6be758f](https://github.com/Udixio/UI/commit/c6be758f))
- ⚠️  **ui:** play(kind?) and state play the first listed motion that is not a presence, in every framework ([36df386f](https://github.com/Udixio/UI/commit/36df386f))
- ⚠️  **motion:** a gesture names its type, not its kind ([5752069e](https://github.com/Udixio/UI/commit/5752069e))
- ⚠️  **motion:** one timing option and one timing grammar for every API ([f612275d](https://github.com/Udixio/UI/commit/f612275d))
- **menu:** open and close the submenu and context menu on the M3 menu motion ([7ff3e931](https://github.com/Udixio/UI/commit/7ff3e931))
- **ui-react:** Motion takes no name for an element that holds only a gesture ([ce0f8bad](https://github.com/Udixio/UI/commit/ce0f8bad))
- **ui-react:** navigation and tab content stay in the DOM, hidden ([4d0cd3ee](https://github.com/Udixio/UI/commit/4d0cd3ee))
- **ui-react:** Presence keeps a removed child until its exit has played, and Motion renders a motion as an element ([86d2ba66](https://github.com/Udixio/UI/commit/86d2ba66))
- **ui-react:** useMotion passes restoreFocus to the presence binding ([1a90e750](https://github.com/Udixio/UI/commit/1a90e750))
- **motion:** play motions on SVG elements, with draw and along ([409ba604](https://github.com/Udixio/UI/commit/409ba604))
- **motion:** bind gestures from HTML and the framework adapters ([21227a40](https://github.com/Udixio/UI/commit/21227a40))
- **motion:** bind values and sequences from the framework adapters ([c41b255d](https://github.com/Udixio/UI/commit/c41b255d))
- **motion:** pause loops from HTML and the framework adapters ([fe00714b](https://github.com/Udixio/UI/commit/fe00714b))
- **motion:** share an identity from HTML and the framework adapters ([f5ef55e9](https://github.com/Udixio/UI/commit/f5ef55e9))
- **motion:** take several motions per element in the framework adapters ([ad0b931e](https://github.com/Udixio/UI/commit/ad0b931e))
- **motion:** bind layout motions from HTML and the framework adapters ([8baf33f8](https://github.com/Udixio/UI/commit/8baf33f8))
- **ui-react:** add useMotion ([21941b4b](https://github.com/Udixio/UI/commit/21941b4b))
- ⚠️  **badge:** drive badge visibility with @udixio/motion ([bfb735e1](https://github.com/Udixio/UI/commit/bfb735e1))
- **ui:** apply the shared reduced-motion policy to switch, slider, progress and search ([fcc1e0ef](https://github.com/Udixio/UI/commit/fcc1e0ef))
- **theme:** share ThemeProvider across frameworks ([5a5b3655](https://github.com/Udixio/UI/commit/5a5b3655))
- **menu:** add nested action menus and refine context menu ([e509afc1](https://github.com/Udixio/UI/commit/e509afc1))
- **split-button:** add Material 3 SplitButton ([f73baa69](https://github.com/Udixio/UI/commit/f73baa69))
- **ui:** add material toolbar ([f9232931](https://github.com/Udixio/UI/commit/f9232931))
- **ui-svelte:** add Slider ([27a76e61](https://github.com/Udixio/UI/commit/27a76e61))
- ⚠️  **tailwind:** switch light and dark with a toggle, nestable without limit ([721586f4](https://github.com/Udixio/UI/commit/721586f4))
- ⚠️  **theme:** let a value Color keep the HCT it was asked for, and sync configured colors ([bdd0f7b3](https://github.com/Udixio/UI/commit/bdd0f7b3))
- **badge:** animate showing and hiding with anime.js ([347c5973](https://github.com/Udixio/UI/commit/347c5973))
- ⚠️  **badge:** deliver the Angular badge as a directive, and put it on rail items ([8d89131c](https://github.com/Udixio/UI/commit/8d89131c))
- **badge:** add the Material 3 badge to both frameworks ([0e241b3b](https://github.com/Udixio/UI/commit/0e241b3b))
- **button:** add support for `hasHref` to adjust display style based on link presence ([6a08df79](https://github.com/Udixio/UI/commit/6a08df79))
- **search:** add cross-framework Search component ([1a8b15a4](https://github.com/Udixio/UI/commit/1a8b15a4))
- **fab:** name the icon in a tooltip by default while compact ([18e7d702](https://github.com/Udixio/UI/commit/18e7d702))
- ⚠️  **fab:** restore the extended label transition and realign the sizes ([2884e56e](https://github.com/Udixio/UI/commit/2884e56e))
- **icon-button:** restore accessible default tooltips ([9bfe6917](https://github.com/Udixio/UI/commit/9bfe6917))
- add "completed" property to ProgressIndicator styling logic ([2b34791a](https://github.com/Udixio/UI/commit/2b34791a))
- update ProgressIndicator component with detailed comments and improved state management ([ab68f077](https://github.com/Udixio/UI/commit/ab68f077))

### 🩹 Fixes

- ⚠️  **core:** core no longer depends on React ([7905742f](https://github.com/Udixio/UI/commit/7905742f))
- **ci:** run the tests of core, ui-react, theme and tailwind ([b6ffd63f](https://github.com/Udixio/UI/commit/b6ffd63f))
- **ui-react:** the type check knows the motion build flag ([08a13047](https://github.com/Udixio/UI/commit/08a13047))
- **badge:** hide first paint with visibility only, not inline opacity ([26a5d036](https://github.com/Udixio/UI/commit/26a5d036))
- **ui-react:** the gesture's focus prop is gestureRestoreFocus, read only with gesture ([655ec573](https://github.com/Udixio/UI/commit/655ec573))
- **ui-react,ui-angular,ui-svelte:** a presence given a motion field is read as a motion ([4e1906d1](https://github.com/Udixio/UI/commit/4e1906d1))
- **motion:** honour what is asked of a name that lands later ([8635fec2](https://github.com/Udixio/UI/commit/8635fec2))
- **ui-react:** the React motion review is applied ([da057438](https://github.com/Udixio/UI/commit/da057438))
- **ui-angular:** keep floating content out of the flow until mounted ([e891d2ea](https://github.com/Udixio/UI/commit/e891d2ea))
- ⚠️  **motion:** contain a failing trigger in the core ([d4028018](https://github.com/Udixio/UI/commit/d4028018))
- **motion:** React's useMotion listens before it attaches, so the entry's events reach its callbacks ([f7fb2787](https://github.com/Udixio/UI/commit/f7fb2787))
- **ui-react,ui-angular,ui-svelte:** create the scroll row only when scrollable ([2c211dd0](https://github.com/Udixio/UI/commit/2c211dd0))
- **ui-react:** type the TabPanel ref as a div ref ([dc849221](https://github.com/Udixio/UI/commit/dc849221))
- **core:** close a navigation rail item's gap with its label when the rail collapses ([ad0468fa](https://github.com/Udixio/UI/commit/ad0468fa))
- **core:** let the side sheet and snackbar close labels be set ([d320fce6](https://github.com/Udixio/UI/commit/d320fce6))
- **motion:** the disappear report has one colon ([dfff7dc1](https://github.com/Udixio/UI/commit/dfff7dc1))
- **motion:** a null trigger value binds nothing and never throws ([75092aaf](https://github.com/Udixio/UI/commit/75092aaf))
- **motion:** an invalid inline spec is unread, not thrown ([2e8107a8](https://github.com/Udixio/UI/commit/2e8107a8))
- **react:** the attachment lives as long as the element, and a legacy name rebinds only the legacy motions ([51762454](https://github.com/Udixio/UI/commit/51762454))
- **ui-react,ui-angular,ui-svelte:** a gesture binds the new box when the root of an element with no box is swapped ([c93cd62c](https://github.com/Udixio/UI/commit/c93cd62c))
- **motion:** a play() asked before its motion is defined plays once the definition arrives ([5011be9b](https://github.com/Udixio/UI/commit/5011be9b))
- **core, ui-react, ui-angular, ui-svelte:** a closed side sheet stays hidden whatever width class its panel carries ([acf80542](https://github.com/Udixio/UI/commit/acf80542))
- **ui-react,ui-angular,ui-svelte:** bind a list of motions one per kind ([8bcec2b1](https://github.com/Udixio/UI/commit/8bcec2b1))
- **core, ui-react, ui-angular, ui-svelte:** the checkbox draws its state from the native input ([f985e284](https://github.com/Udixio/UI/commit/f985e284))
- **motion:** a deferred play() replays a reveal, as its binding does ([c85c7f36](https://github.com/Udixio/UI/commit/c85c7f36))
- **motion,ui-react,ui-angular,ui-svelte:** the adapters report a misspelt motion name in development ([8b4fc740](https://github.com/Udixio/UI/commit/8b4fc740))
- **ui-react:** <Motion present> keeps its element in the DOM, hidden while absent, as an HTML element with hidden ([f345a84e](https://github.com/Udixio/UI/commit/f345a84e))
- **fab-menu:** move focus into the menu only when the trigger opens it ([7b32a2fa](https://github.com/Udixio/UI/commit/7b32a2fa))
- **navigation-rail:** the rail's width animates on its spring instead of jumping to 220 px ([11c49ac9](https://github.com/Udixio/UI/commit/11c49ac9))
- **ui-react:** apply a motion presence in a layout effect ([d18332c1](https://github.com/Udixio/UI/commit/d18332c1))
- **snackbar:** the close icon takes the inverse tokens of the current scheme ([51fb32d9](https://github.com/Udixio/UI/commit/51fb32d9))
- the workspace defines the motion checks flag where it resolves the motion sources ([2897f609](https://github.com/Udixio/UI/commit/2897f609))
- **ui-react:** Tabs forwards its other attributes to the tablist ([1257b60b](https://github.com/Udixio/UI/commit/1257b60b))
- **ui-react, ui-angular, ui-svelte:** the DatePicker's first render carries no locale- or clock-dependent text ([#418](https://github.com/Udixio/UI/issues/418))
- **ui-react:** useMotion hands a presence and a replay to a motion not defined yet ([387d8ecf](https://github.com/Udixio/UI/commit/387d8ecf))
- **motion:** start a deferred loop paused when it was bound paused ([44e7a742](https://github.com/Udixio/UI/commit/44e7a742))
- **ui:** align native element parity ([67d2d99c](https://github.com/Udixio/UI/commit/67d2d99c))
- **checkbox:** compact layout footprint ([12fc9ef0](https://github.com/Udixio/UI/commit/12fc9ef0))
- **context-menu:** let menu shadow escape popup wrapper ([88095ab7](https://github.com/Udixio/UI/commit/88095ab7))
- **ci:** preserve Nx release selection for prereleases ([42a2f357](https://github.com/Udixio/UI/commit/42a2f357))
- **theme:** defer bundler theme loading ([a94ed4fc](https://github.com/Udixio/UI/commit/a94ed4fc))
- **ui:** restore toolbar adapter build parity ([eccef39f](https://github.com/Udixio/UI/commit/eccef39f))
- **ui:** align search with material dimensions ([aee66244](https://github.com/Udixio/UI/commit/aee66244))
- ⚠️  **tooltip:** let a closed surface pass pointers, inherit the anchor's theme, and follow the M3 tokens ([d18d8864](https://github.com/Udixio/UI/commit/d18d8864))
- **navigation-rail:** notify a selection once, whatever the callback identity ([e58203fc](https://github.com/Udixio/UI/commit/e58203fc))
- **badge:** give the Angular string-form classes a target ([efc55a0c](https://github.com/Udixio/UI/commit/efc55a0c))
- **badge:** announce the description as live-region content, not a name ([4db7e989](https://github.com/Udixio/UI/commit/4db7e989))
- **badge:** stop clamping the label, and anchor the examples to icons ([fc758c92](https://github.com/Udixio/UI/commit/fc758c92))
- ⚠️  **chip:** give Angular the selection transition React always had ([1c08bdb6](https://github.com/Udixio/UI/commit/1c08bdb6))
- **state-layer:** guard the removed prop, and stop documenting a dead capability ([8ebd7e99](https://github.com/Udixio/UI/commit/8ebd7e99))
- ⚠️  **state-layer:** let the colour prop win, and stop failing silently ([b876b659](https://github.com/Udixio/UI/commit/b876b659))
- **tooltip:** align rich tooltip action labels with the supporting text ([656511aa](https://github.com/Udixio/UI/commit/656511aa))
- **search:** align contained results and dismissal ([ccc7c2de](https://github.com/Udixio/UI/commit/ccc7c2de))
- **fab-menu:** restore synchronized trigger motion ([ff2566b7](https://github.com/Udixio/UI/commit/ff2566b7))
- **button:** keep flex display for links ([73e7f252](https://github.com/Udixio/UI/commit/73e7f252))
- **button:** align edgeAligned tests and docs ([3b088d81](https://github.com/Udixio/UI/commit/3b088d81))
- **theme:** synchronize dynamic palette overrides ([3072edb1](https://github.com/Udixio/UI/commit/3072edb1))
- **button:** set `edgeAligned` default to `false` in React and Angular ([b213761a](https://github.com/Udixio/UI/commit/b213761a))
- **fab:** update default size to "small" in Angular and React implementations ([a318d0bf](https://github.com/Udixio/UI/commit/a318d0bf))
- **ui-react:** make RequiredNullable actually keep undefined ([7c02d63f](https://github.com/Udixio/UI/commit/7c02d63f))
- **ui-react:** accept React 19 nullable refs on Tooltip ([e6f9a2b5](https://github.com/Udixio/UI/commit/e6f9a2b5))
- **text-field:** resolve select label from projected MenuItem children ([72dad289](https://github.com/Udixio/UI/commit/72dad289))
- **tooltip:** restore Material interaction and motion ([090d4eb6](https://github.com/Udixio/UI/commit/090d4eb6))
- **text-field:** align outlined label with leading icon ([0dc1fb1d](https://github.com/Udixio/UI/commit/0dc1fb1d))

### 🔥 Performance

- **ui-react,ui-angular,ui-svelte:** values, sequences and gestures bind through the loaded motion module ([c64da5ee](https://github.com/Udixio/UI/commit/c64da5ee))

### ⚠️  Breaking Changes

- **core:** core no longer depends on React  ([7905742f](https://github.com/Udixio/UI/commit/7905742f))
  `ReactProps` is no longer exported by @udixio/core;
  import it from @udixio/ui-react.
- **motion:** a loop plays from its motion alone, and its handle pauses it  ([e0630a42](https://github.com/Udixio/UI/commit/e0630a42))
- **motion:** contain a failing trigger in the core  ([d4028018](https://github.com/Udixio/UI/commit/d4028018))
  a failing trigger no longer makes attach, update,
  setPresent, play or detach throw. The failure is reported in development
  and the element keeps its other triggers.
- **ui:** getBinding() and getMotion() without a kind find what play() without a kind plays  ([221770d7](https://github.com/Udixio/UI/commit/221770d7))
  getMotion(el) without a kind no longer prefers the presence, and getMotions(el) is in listed order.
- **ui-react:** a step of a sequence is <Motion step>, and useMotionSequence().play() returns the choreography's handle  ([c6be758f](https://github.com/Udixio/UI/commit/c6be758f))
- **ui:** play(kind?) and state play the first listed motion that is not a presence, in every framework  ([36df386f](https://github.com/Udixio/UI/commit/36df386f))
- **motion:** a gesture names its type, not its kind  ([5752069e](https://github.com/Udixio/UI/commit/5752069e))
- **motion:** one timing option and one timing grammar for every API  ([f612275d](https://github.com/Udixio/UI/commit/f612275d))
- **badge:** drive badge visibility with @udixio/motion  ([bfb735e1](https://github.com/Udixio/UI/commit/bfb735e1))
  BadgeProps.transition devient motion ; udxBadgeTransition devient udxBadgeMotion
- **tailwind:** switch light and dark with a toggle, nestable without limit  ([721586f4](https://github.com/Udixio/UI/commit/721586f4))
  the emitted CSS no longer contains hex values on
  `--color-*`; anything parsing them must read `--udx-light-*` /
  `--udx-dark-*`. The goldens also absorb the pending Tailwind 4.3 drift.
- **tooltip:** let a closed surface pass pointers, inherit the anchor's theme, and follow the M3 tokens  ([d18d8864](https://github.com/Udixio/UI/commit/d18d8864))
- **theme:** let a value Color keep the HCT it was asked for, and sync configured colors  ([bdd0f7b3](https://github.com/Udixio/UI/commit/bdd0f7b3))
- **badge:** deliver the Angular badge as a directive, and put it on rail items  ([8d89131c](https://github.com/Udixio/UI/commit/8d89131c))
  `udx-badge` is removed in favour of `[udxBadge]`.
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

- Updated @udixio/tailwind to 6.0.0
- Updated @udixio/motion to 1.0.0
- Updated @udixio/theme to 6.0.0
- Updated @udixio/core to 1.0.0
- Updated @udixio/icons-rounded-400 to 1.0.0

### ❤️ Thank You

- Alexis
- Claude
- Claude Fable 5.2
- Claude Haiku 5.5
- Claude Opus 5
- Claude Opus 5.5
- Joël VIGREUX

## 5.1.0-next.22 (2026-10-25)

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 5.0.1-next.14
- Updated @udixio/theme to 5.0.1-next.12
- Updated @udixio/core to 0.2.2-next.17
- Updated @udixio/icons-rounded-400 to 0.2.2-next.8

## 5.1.0-next.21 (2026-10-23)

### 🩹 Fixes

- **ui:** align native element parity ([67d2d99c](https://github.com/Udixio/UI/commit/67d2d99c))
- **checkbox:** compact layout footprint ([12fc9ef0](https://github.com/Udixio/UI/commit/12fc9ef0))
- **context-menu:** let menu shadow escape popup wrapper ([88095ab7](https://github.com/Udixio/UI/commit/88095ab7))

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 5.0.1-next.13
- Updated @udixio/core to 0.2.2-next.16

### ❤️ Thank You

- Joël VIGREUX

## 5.1.0-next.19 (2026-10-08)

### 🚀 Features

- **theme:** share ThemeProvider across frameworks ([5a5b3655](https://github.com/Udixio/UI/commit/5a5b3655))

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 5.0.1-next.11
- Updated @udixio/theme to 5.0.1-next.11
- Updated @udixio/core to 0.2.2-next.15
- Updated @udixio/icons-rounded-400 to 0.2.2-next.6

### ❤️ Thank You

- Joël VIGREUX

## 5.1.0-next.18 (2026-10-08)

### 🚀 Features

- **menu:** add nested action menus and refine context menu ([e509afc1](https://github.com/Udixio/UI/commit/e509afc1))

### 🧱 Updated Dependencies

- Updated @udixio/core to 0.2.2-next.14

### ❤️ Thank You

- Joël VIGREUX

## 5.1.0-next.16 (2026-09-25)

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 5.0.1-next.10
- Updated @udixio/theme to 5.0.1-next.10

## 5.1.0-next.15 (2026-09-25)

### 🩹 Fixes

- **ci:** preserve Nx release selection for prereleases ([42a2f357](https://github.com/Udixio/UI/commit/42a2f357))
- **theme:** defer bundler theme loading ([a94ed4fc](https://github.com/Udixio/UI/commit/a94ed4fc))

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 5.0.1-next.9
- Updated @udixio/theme to 5.0.1-next.9
- Updated @udixio/core to 0.2.2-next.12
- Updated @udixio/icons-rounded-400 to 0.2.2-next.5

### ❤️ Thank You

- Joël VIGREUX

## 5.1.0-next.14 (2026-09-23)

### 🚀 Features

- **ui:** add material toolbar ([f9232931](https://github.com/Udixio/UI/commit/f9232931))

### 🩹 Fixes

- **ui:** restore toolbar adapter build parity ([eccef39f](https://github.com/Udixio/UI/commit/eccef39f))
- **ui:** align search with material dimensions ([aee66244](https://github.com/Udixio/UI/commit/aee66244))

### 🧱 Updated Dependencies

- Updated @udixio/core to 0.2.2-next.11

### ❤️ Thank You

- Joël VIGREUX

## 5.1.0-next.11 (2026-09-18)

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 5.0.1-next.6
- Updated @udixio/theme to 5.0.1-next.6

## 5.1.0-next.10 (2026-09-18)

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 5.0.1-next.5
- Updated @udixio/theme to 5.0.1-next.5
- Updated @udixio/core to 0.2.2-next.9
- Updated @udixio/icons-rounded-400 to 0.2.2-next.3

## 5.1.0-next.9 (2026-09-17)

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 5.0.1-next.4
- Updated @udixio/theme to 5.0.1-next.4

## 5.1.0-next.8 (2026-09-17)

### 🧱 Updated Dependencies

- Updated @udixio/core to 0.2.2-next.8

## 5.1.0-next.6 (2026-08-28)

### 🩹 Fixes

- **search:** align contained results and dismissal ([ccc7c2de](https://github.com/Udixio/UI/commit/ccc7c2de))

### 🧱 Updated Dependencies

- Updated @udixio/core to 0.2.2-next.6

### ❤️ Thank You

- Joël VIGREUX

## 5.1.0-next.5 (2026-08-27)

### 🩹 Fixes

- **fab-menu:** restore synchronized trigger motion ([ff2566b7](https://github.com/Udixio/UI/commit/ff2566b7))

### 🧱 Updated Dependencies

- Updated @udixio/core to 0.2.2-next.5

### ❤️ Thank You

- Joël VIGREUX

## 5.1.0-next.4 (2026-08-26)

### 🩹 Fixes

- **button:** keep flex display for links ([73e7f252](https://github.com/Udixio/UI/commit/73e7f252))

### 🧱 Updated Dependencies

- Updated @udixio/core to 0.2.2-next.4

### ❤️ Thank You

- Joël VIGREUX

## 5.1.0-next.3 (2026-08-24)

### 🚀 Features

- **button:** add support for `hasHref` to adjust display style based on link presence ([6a08df79](https://github.com/Udixio/UI/commit/6a08df79))
- **search:** add cross-framework Search component ([1a8b15a4](https://github.com/Udixio/UI/commit/1a8b15a4))

### 🩹 Fixes

- **button:** align edgeAligned tests and docs ([3b088d81](https://github.com/Udixio/UI/commit/3b088d81))
- **theme:** synchronize dynamic palette overrides ([3072edb1](https://github.com/Udixio/UI/commit/3072edb1))
- **button:** set `edgeAligned` default to `false` in React and Angular ([b213761a](https://github.com/Udixio/UI/commit/b213761a))
- **fab:** update default size to "small" in Angular and React implementations ([a318d0bf](https://github.com/Udixio/UI/commit/a318d0bf))

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 5.0.1-next.2
- Updated @udixio/theme to 5.0.1-next.2
- Updated @udixio/core to 0.2.2-next.3
- Updated @udixio/icons-rounded-400 to 0.2.2-next.2

### ❤️ Thank You

- Joël VIGREUX

## 5.1.0-next.1 (2026-08-16)

### 🩹 Fixes

- **text-field:** resolve select label from projected MenuItem children ([72dad289](https://github.com/Udixio/UI/commit/72dad289))

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 5.0.1-next.0
- Updated @udixio/theme to 5.0.1-next.0
- Updated @udixio/core to 0.2.2-next.1
- Updated @udixio/icons-rounded-400 to 0.2.2-next.0

### ❤️ Thank You

- Claude Opus 5
- Joël VIGREUX

## 5.1.0-next.0 (2026-08-13)

### 🚀 Features

- **icon-button:** restore accessible default tooltips ([9bfe6917](https://github.com/Udixio/UI/commit/9bfe6917))

### 🩹 Fixes

- **tooltip:** restore Material interaction and motion ([090d4eb6](https://github.com/Udixio/UI/commit/090d4eb6))
- **text-field:** align outlined label with leading icon ([0dc1fb1d](https://github.com/Udixio/UI/commit/0dc1fb1d))

### 🧱 Updated Dependencies

- Updated @udixio/core to 0.2.2-next.0

### ❤️ Thank You

- Joël VIGREUX

## 5.0.1 (2026-08-11)

### 🧱 Updated Dependencies

- Updated @udixio/core to 0.2.1

# 5.0.0 (2026-08-11)

### 🚀 Features

- ⚠️  **theme:** fold Hct into Color as the single color type ([64637405](https://github.com/Udixio/UI/commit/64637405))

### ⚠️  Breaking Changes

- **theme:** fold Hct into Color as the single color type  ([64637405](https://github.com/Udixio/UI/commit/64637405))
  Hct is removed. Use Color.from({ hue, chroma, tone }) instead
  of Hct.from(h, c, t), Color.fromHex(hex) instead of Hct.fromInt(argbFromHex(hex)),
  and the .hue/.chroma/.tone/.hex/.argb/.rgb getters instead of getHct(),
  getHex(), getArgb(), getRgb() and getTone(). Palette.getHct(tone) is now
  Palette.getColor(tone).
  Verified behaviour-identical: 8928 generated colors (5 variants x 4 source
  colors x light/dark x 4 contrast levels, custom palette included) compared
  against HEAD — zero differences.

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 5.0.0
- Updated @udixio/theme to 5.0.0
- Updated @udixio/core to 0.2.0
- Updated @udixio/icons-rounded-400 to 0.2.1

### ❤️ Thank You

- Claude Opus 5
- Joël VIGREUX

# 4.0.0 (2026-08-10)

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 4.0.0
- Updated @udixio/theme to 4.0.0

## 3.0.1 (2026-08-10)

### 🧱 Updated Dependencies

- Updated @udixio/core to 0.1.1

## 3.0.0 (Unreleased)

### 💥 Breaking Changes

- **button:** replace `disableTextMargins` with the positive `edgeAligned` contract.
- **button:** replace `allowShapeTransformation` with `shapeFeedback: 'morph' | 'none'`.
- **button:** require exactly one React content source (`label` or `children`) and use explicit `aria-label` for non-text content.
- **button:** replace the legacy `activated` / `onToggle` state contract with `toggleable`, `pressed`, `defaultPressed`, and `onPressedChange`.
- **icon-button:** replace `iconSelected`, `activated`, `onToggle`, and `allowShapeTransformation` with `pressedIcon`, the shared pressed-state contract, and `shapeFeedback`.
- **icon-button:** require `label` and `icon`, remove text children and the implicit tooltip, and make disabled links inert.
- **fab:** require `label` and `icon`, remove text children and implicit tooltip behavior, default actions to `type="button"`, and make disabled links inert.
- **fab:** remove the React-only `transition` prop; FAB motion is now owned by shared component behavior and surrounding layout.
- **fab-menu:** replace React-only `Button` children with the shared `actions` model and `onActionSelect` / `actionSelect`; transition choreography, focus, and dismissal now use the cross-framework Motion JavaScript controller.

No compatibility aliases are included. See each component overview migration table for consumer changes.

## 2.11.0 (2026-04-11)

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.5.0
- Updated @udixio/theme to 2.1.22

## 2.10.19 (2026-04-11)

### 🚀 Features

- **tailwind:** add SSR-compatible CSS output for plugins ([b79430c](https://github.com/Udixio/UI/commit/b79430c))

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.4.21
- Updated @udixio/theme to 2.1.21

### ❤️ Thank You

- Joël VIGREUX

## 2.10.18 (2026-04-10)

### 🚀 Features

- **ui-react:** add `generateThemeCss` utility for SSR and dynamic themes ([47bed11](https://github.com/Udixio/UI/commit/47bed11))

### ❤️ Thank You

- Joël VIGREUX

## 2.10.17 (2026-04-10)

### 🚀 Features

- **theme:** enhance theme configuration and improve plugin serialization ([789ad63](https://github.com/Udixio/UI/commit/789ad63))

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.4.20
- Updated @udixio/theme to 2.1.20

### ❤️ Thank You

- Joël VIGREUX

## 2.10.16 (2026-04-09)

### 🚀 Features

- **ui-react:** add theme worker export and refine worker message cloning ([d856270](https://github.com/Udixio/UI/commit/d856270))

### ❤️ Thank You

- Joël VIGREUX

## 2.10.15 (2026-04-09)

This was a version bump only for @udixio/ui-react to align it with other projects, there were no code changes.

## 2.10.14 (2026-04-09)

This was a version bump only for @udixio/ui-react to align it with other projects, there were no code changes.

## 2.10.13 (2026-04-09)

### 🚀 Features

- **config:** enhance Vite worker and output configuration ([1945ca4](https://github.com/Udixio/UI/commit/1945ca4))

### 🩹 Fixes

- **theme:** use ES module URL for worker initialization in ThemeProvider ([b4a8639](https://github.com/Udixio/UI/commit/b4a8639))

### ❤️ Thank You

- Joël VIGREUX

## 2.10.12 (2026-04-09)

### 🚀 Features

- **config:** update tsconfig and worker initialization for multi-package icon support ([8beb5ba](https://github.com/Udixio/UI/commit/8beb5ba))
- **theme:** remove throttling and enhance load handling ([a7335da](https://github.com/Udixio/UI/commit/a7335da))
- **theme:** add worker-based CSS generation and theme serialization ([14af45b](https://github.com/Udixio/UI/commit/14af45b))
- **theme:** sync palettes in ThemeProvider using `themeApi.palettes.sync` ([66bac8b](https://github.com/Udixio/UI/commit/66bac8b))
- **progress-indicator:** improve linear-indeterminate animation with margin adjustments ([57d329b](https://github.com/Udixio/UI/commit/57d329b))
- **carousel:** optimize layout and rendering performance ([bd9f8d2](https://github.com/Udixio/UI/commit/bd9f8d2))
- **card:** rename `isInteractive` to `interactive` and enhance styles ([c223e40](https://github.com/Udixio/UI/commit/c223e40))
- **progress-indicator:** refine linear-indeterminate animation and adjust styles ([0dbbb9f](https://github.com/Udixio/UI/commit/0dbbb9f))
- **progress-indicator:** refine linear animation handling and enhance styles ([520384e](https://github.com/Udixio/UI/commit/520384e))
- **progress-indicator:** enhance transition logic and add circular-determinate variant ([5e00a3a](https://github.com/Udixio/UI/commit/5e00a3a))

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.4.19
- Updated @udixio/theme to 2.1.19

### ❤️ Thank You

- Joël VIGREUX

## 2.10.11 (2026-03-22)

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.4.18
- Updated @udixio/theme to 2.1.18

## 2.10.10 (2026-03-21)

### 🩹 Fixes

- **button:** add `w-fit` class to button styles for improved size handling ([4cd77b0](https://github.com/Udixio/UI/commit/4cd77b0))

### ❤️ Thank You

- Joël VIGREUX

## 2.10.9 (2026-03-20)

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.4.17
- Updated @udixio/theme to 2.1.17

## 2.10.8 (2026-03-02)

### 🩹 Fixes

- **menu:** add `max-w-full` class to support responsive menu width ([1043649](https://github.com/Udixio/UI/commit/1043649))
- **menu:** ensure variant is preserved for nested menu items ([6c55c0e](https://github.com/Udixio/UI/commit/6c55c0e))

### ❤️ Thank You

- Joël VIGREUX

## 2.10.7 (2026-02-23)

### 🩹 Fixes

- **icon:** update default color fallback to empty string in style attribute ([bda1694](https://github.com/Udixio/UI/commit/bda1694))

### ❤️ Thank You

- Joël VIGREUX

## 2.10.6 (2026-02-15)

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.4.16
- Updated @udixio/theme to 2.1.16

## 2.10.5 (2026-02-15)

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.4.15
- Updated @udixio/theme to 2.1.15

## 2.10.4 (2026-02-13)

### 🩹 Fixes

- **text-field:** update `options` prop to use `MenuItemInterface` and improve selection handling ([8cb7537](https://github.com/Udixio/UI/commit/8cb7537))
- **menu:** remove unused props and simplify components ([f8bf152](https://github.com/Udixio/UI/commit/f8bf152))

### ❤️ Thank You

- Joël VIGREUX

## 2.10.3 (2026-02-12)

### 🚀 Features

- **menu:** add toggleable `MenuItem` with `onToggle` and `activated` support ([052c57f](https://github.com/Udixio/UI/commit/052c57f))
- **menu:** add link support to `MenuItem` ([35e4c51](https://github.com/Udixio/UI/commit/35e4c51))

### ❤️ Thank You

- Joël VIGREUX

## 2.10.2 (2026-02-08)

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.4.14
- Updated @udixio/theme to 2.1.14

## 2.10.1 (2026-02-05)

### 🩹 Fixes

- optimize SVG attribute injection logic ([e1c89e4](https://github.com/Udixio/UI/commit/e1c89e4))

### ❤️ Thank You

- Joël VIGREUX

## 2.10.0 (2026-02-05)

### 🚀 Features

- improve SVG attribute handling in `Icon` component ([faf94cb](https://github.com/Udixio/UI/commit/faf94cb))

### ❤️ Thank You

- Joël VIGREUX

## 2.9.24 (2026-02-05)

### 🚀 Features

- **ui-react, docs:** add `ContextMenu` component and update documentation ([58a431e](https://github.com/Udixio/UI/commit/58a431e))
- **ui-react, docs:** add `label` support for `MenuGroup` and update styles ([f9ad9e0](https://github.com/Udixio/UI/commit/f9ad9e0))
- **ui-react:** refine `Menu` interface, styles, and behavior ([043ebe6](https://github.com/Udixio/UI/commit/043ebe6))
- **ui-react:** add `MenuGroup` styling and enhance `Menu` handling ([8511906](https://github.com/Udixio/UI/commit/8511906))
- **ui-react, docs:** add `MenuGroup` component and update documentation ([451dfb2](https://github.com/Udixio/UI/commit/451dfb2))
- **ui-react:** refine `Menu` styles and adjust positioning ([be29812](https://github.com/Udixio/UI/commit/be29812))
- **ui-react:** enhance `MenuItem` with improved submenu handling and additional alignment options ([5f35232](https://github.com/Udixio/UI/commit/5f35232))
- **ui-react:** add submenu support to `MenuItem` and improve `AnchorPositioner` ([6657da2](https://github.com/Udixio/UI/commit/6657da2))
- **ui-react:** introduce `Menu` component for dropdown functionality ([7cc5621](https://github.com/Udixio/UI/commit/7cc5621))

### 🩹 Fixes

- **ui-react:** ensure `MenuItem` does not shrink in flex containers ([22e5baf](https://github.com/Udixio/UI/commit/22e5baf))

### ❤️ Thank You

- Joël VIGREUX

## 2.9.23 (2026-02-03)

### 🩹 Fixes

- **ui-react:** improve `TextField` date picker toggling and accessibility ([428cdbb](https://github.com/Udixio/UI/commit/428cdbb))

### ❤️ Thank You

- Joël VIGREUX

## 2.9.22 (2026-02-03)

### 🩹 Fixes

- **ui-react:** remove unused `autoFocus` prop from `TextField` and update docs ([6d22b28](https://github.com/Udixio/UI/commit/6d22b28))

### ❤️ Thank You

- Joël VIGREUX

## 2.9.21 (2026-02-03)

### 🚀 Features

- **ui-react:** add `autoFocus` prop to `TextField` component ([0ee6e4f](https://github.com/Udixio/UI/commit/0ee6e4f))

### ❤️ Thank You

- Joël VIGREUX

## 2.9.20 (2026-02-03)

### 🩹 Fixes

- **ui-react:** add `onFocus` and `onBlur` support to `TextField` interface ([7b48250](https://github.com/Udixio/UI/commit/7b48250))

### ❤️ Thank You

- Joël VIGREUX

## 2.9.19 (2026-02-03)

### 🚀 Features

- **ui-react:** improve `TextField` and `AnchorPositioner` with date picker handling ([32ebd5e](https://github.com/Udixio/UI/commit/32ebd5e))

### 🩹 Fixes

- **ui-react:** refactor `TextField` focus and blur handling ([c808202](https://github.com/Udixio/UI/commit/c808202))
- **ui-react:** improve `TextField` and `AnchorPositioner` with date picker handling ([61833e9](https://github.com/Udixio/UI/commit/61833e9))

### ❤️ Thank You

- Joël VIGREUX

## 2.9.18 (2026-02-03)

### 🩹 Fixes

- **ui-react:** render `AnchorPositioner` using `createPortal` ([c88c691](https://github.com/Udixio/UI/commit/c88c691))

### ❤️ Thank You

- Joël VIGREUX

## 2.9.17 (2026-02-03)

### 🚀 Features

- **ui-react:** add support for `onFocus` and `onBlur` props passthrough in `TextField` ([6142846](https://github.com/Udixio/UI/commit/6142846))

### 🩹 Fixes

- **ui-react:** add support for `onFocus` and `onBlur` props passthrough in `TextField` ([c26dce0](https://github.com/Udixio/UI/commit/c26dce0))

### ❤️ Thank You

- Joël VIGREUX

## 2.9.16 (2026-02-02)

### 🚀 Features

- **ui-react:** add `TextFieldInterface` import to `TextField` component ([fa7032a](https://github.com/Udixio/UI/commit/fa7032a))

### 🩹 Fixes

- **ui-react:** enhance FabMenu button styles with text wrapping adjustments ([0d015da](https://github.com/Udixio/UI/commit/0d015da))

### ❤️ Thank You

- Joël VIGREUX

## 2.9.15 (2026-02-02)

### 🚀 Features

- **ui-react:** replace `useTooltipPosition` hook with `AnchorPositioner` component ([755bc5d](https://github.com/Udixio/UI/commit/755bc5d))

### 🩹 Fixes

- **ui-react:** improve tooltip and text field positioning logic ([d3183c7](https://github.com/Udixio/UI/commit/d3183c7))

### ❤️ Thank You

- Joël VIGREUX

## 2.9.14 (2026-02-02)

### 🚀 Features

- **ui-react:** enhance `DatePicker` with year selection and improved navigation ([95df26c](https://github.com/Udixio/UI/commit/95df26c))
- **ui-react:** add animations to `DatePicker` for month transitions ([f4d6e26](https://github.com/Udixio/UI/commit/f4d6e26))
- **ui-react:** add `DatePicker` component with single/range selection and advanced customization ([5de514f](https://github.com/Udixio/UI/commit/5de514f))
- **ui-react:** rename `isInteractive` prop to `interactive` in Card component ([af49a1d](https://github.com/Udixio/UI/commit/af49a1d))
- **ui-react:** make `title` and `icon` props optional in `IconButton` ([a66e4dd](https://github.com/Udixio/UI/commit/a66e4dd))
- **ui-react:** add `children` prop support to `State` component ([56f3a98](https://github.com/Udixio/UI/commit/56f3a98))
- **doc:** document `Checkbox` usage and API details ([19c3bc1](https://github.com/Udixio/UI/commit/19c3bc1))
- **ui-react:** rename `isInteractive` prop to `interactive` across Card component ([81b9abb](https://github.com/Udixio/UI/commit/81b9abb))
- **ui-react:** add `@parent` metadata to Tabs components for improved API organization ([b60357e](https://github.com/Udixio/UI/commit/b60357e))
- **ui-react:** add Checkbox component with controlled/uncontrolled states and styles ([2d470dc](https://github.com/Udixio/UI/commit/2d470dc))
- **ui-react:** simplify TextField props and documentation for better clarity ([eb316bc](https://github.com/Udixio/UI/commit/eb316bc))
- **ui-react:** refactor TextField and FabMenu for improved flexibility and stability ([1a26d63](https://github.com/Udixio/UI/commit/1a26d63))

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.4.13
- Updated @udixio/theme to 2.1.13

### ❤️ Thank You

- Joël VIGREUX

## 2.9.13 (2026-01-30)

### 🚀 Features

- **ui-react:** sync component state with updated props via `useEffect` ([086671b](https://github.com/Udixio/UI/commit/086671b))

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.4.12
- Updated @udixio/theme to 2.1.12

### ❤️ Thank You

- Joël VIGREUX

## 2.9.12 (2026-01-26)

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.4.11

## 2.9.11 (2026-01-26)

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.4.10

## 2.9.10 (2026-01-23)

### 🚀 Features

- **ui-react:** add targetRef handlers to Tooltip for improved accessibility and interactivity ([1c4e5b4](https://github.com/Udixio/UI/commit/1c4e5b4))
- **docs:** integrate interactive component previews using `@udixio/ui-react` ([ee40307](https://github.com/Udixio/UI/commit/ee40307))
- **docs:** add development and accessibility notes to component documentation ([2b6cfd1](https://github.com/Udixio/UI/commit/2b6cfd1))

### ❤️ Thank You

- Joël VIGREUX

## 2.9.9 (2026-01-19)

### 🚀 Features

- **docs:** add API documentation for Chips, Tab components, Tooltip, and hooks ([65dd0ef](https://github.com/Udixio/UI/commit/65dd0ef))

### 🩹 Fixes

- **ui-react:** rename `ToolTip` to `Tooltip` for consistency across components ([3c29f02](https://github.com/Udixio/UI/commit/3c29f02))

### ❤️ Thank You

- Joël VIGREUX

## 2.9.8 (2026-01-18)

### 🩹 Fixes

- **ui-react:** escape slash in group state selectors for CSS compatibility ([9c96104](https://github.com/Udixio/UI/commit/9c96104))
- **ui-react:** refine card styles, enhance theme color support, and update dependencies ([b89ca17](https://github.com/Udixio/UI/commit/b89ca17))

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.4.9
- Updated @udixio/theme to 2.1.11

### ❤️ Thank You

- Joël VIGREUX

## 2.9.7 (2026-01-18)

### 🚀 Features

- **ui-react:** enhance ghost chip creation and editing logic in `Chips` ([8b04a1a](https://github.com/Udixio/UI/commit/8b04a1a))
- **ui-react:** integrate `lenis` for smooth scrolling and enhance `SmoothScroll` API ([252c043](https://github.com/Udixio/UI/commit/252c043))
- **ui-react:** add guard to prevent duplicate chip creation in `Chips` component ([db0a903](https://github.com/Udixio/UI/commit/db0a903))
- **ui-react:** add editable ghost chip support for input variant in `Chips` ([b94a6fa](https://github.com/Udixio/UI/commit/b94a6fa))

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.4.8
- Updated @udixio/theme to 2.1.10

### ❤️ Thank You

- Joël VIGREUX

## 2.9.6 (2026-01-09)

### 🚀 Features

- **ui-react:** add `TabGroup` component and enhance tab navigation system ([3e65048](https://github.com/Udixio/UI/commit/3e65048))
- **ui-react:** support panel content in `Tab` component and improve label handling ([3f052b4](https://github.com/Udixio/UI/commit/3f052b4))

### 🩹 Fixes

- **ui-react:** simplify `TabPanels` component and update animation styles ([8c705f4](https://github.com/Udixio/UI/commit/8c705f4))

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.4.7
- Updated @udixio/theme to 2.1.9

### ❤️ Thank You

- Joël VIGREUX

## 2.9.5 (2026-01-07)

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.4.6
- Updated @udixio/theme to 2.1.8

## 2.9.4 (2026-01-07)

### 🚀 Features

- **ui-react:** enhance `ToolTip` with transition support and refined variant styles ([d663d98](https://github.com/Udixio/UI/commit/d663d98))
- **ui-react:** add `label` class to `fab-menu` styles for text wrapping adjustments ([f5d7fb0](https://github.com/Udixio/UI/commit/f5d7fb0))

### 🩹 Fixes

- **ui-react:** add `label` class to `fab-menu` styles for nowrap text handling ([3084ace](https://github.com/Udixio/UI/commit/3084ace))
- **ui-react:** add `label` class to `fab-menu` styles for text wrapping adjustments ([511a67a](https://github.com/Udixio/UI/commit/511a67a))

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.4.5
- Updated @udixio/theme to 2.1.7

### ❤️ Thank You

- Joël VIGREUX

## 2.9.3 (2025-12-16)

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.4.4
- Updated @udixio/theme to 2.1.6

## 2.9.2 (2025-12-16)

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.4.3
- Updated @udixio/theme to 2.1.5

## 2.9.1 (2025-12-16)

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.4.2
- Updated @udixio/theme to 2.1.4

## 2.9.0 (2025-12-16)

### 🚀 Features

- **ui-react:** improve scroll handling and deprecate unstable effects ([4a20ed6](https://github.com/Udixio/UI/commit/4a20ed6))
- **ui-react:** improve `Chips` scroll behavior for better focus and editing UX ([401e6e8](https://github.com/Udixio/UI/commit/401e6e8))
- **ui-react:** enhance `Chip` and `Chips` with advanced editing and focus behavior ([94ea2d9](https://github.com/Udixio/UI/commit/94ea2d9))
- **ui-react:** add inline editing and chip creation for `Chips` (variant="input") ([2d6fa0e](https://github.com/Udixio/UI/commit/2d6fa0e))
- **ui-react:** refactor `Chips` to support controlled and uncontrolled modes ([9a6beed](https://github.com/Udixio/UI/commit/9a6beed))
- **ui-react:** add drag and drop support to `Chip` component ([2d36fb9](https://github.com/Udixio/UI/commit/2d36fb9))
- **ui-react:** enhance `Chip` component with improved selection and keyboard accessibility ([99f0dd5](https://github.com/Udixio/UI/commit/99f0dd5))
- **ui-react:** add `Chips` component with support for multiple variants and improved navigation ([a0725a1](https://github.com/Udixio/UI/commit/a0725a1))
- **ui-react:** enhance `Chip` component with new props and refactored logic ([453f12e](https://github.com/Udixio/UI/commit/453f12e))
- **ui-react:** introduce `Chip` component with support for multiple variants and custom behavior ([2745b66](https://github.com/Udixio/UI/commit/2745b66))

### 🩹 Fixes

- **ui-react:** update focus logic and remove redundant scrollable padding in `Chip` and `Chips` ([8cb7697](https://github.com/Udixio/UI/commit/8cb7697))

### ❤️ Thank You

- Joël VIGREUX

## 2.8.4 (2025-11-24)

### 🩹 Fixes

- **ui-react:** remove unused `type` prop from `IconButton` ([906f757](https://github.com/Udixio/UI/commit/906f757))

### ❤️ Thank You

- Joël VIGREUX

## 2.8.3 (2025-11-05)

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.4.1
- Updated @udixio/theme to 2.1.3

## 2.8.2 (2025-11-04)

### 🩹 Fixes

- **ui-react:** add unique `layoutId` to `FabMenu` with `uuid` for improved animation isolation ([06c5f7a](https://github.com/Udixio/UI/commit/06c5f7a))

### ❤️ Thank You

- Joël VIGREUX

## 2.8.1 (2025-11-04)

### 🩹 Fixes

- **ui-react:** enhance scroll handling with auto-detection of scrollable parents ([85f33ca](https://github.com/Udixio/UI/commit/85f33ca))

### ❤️ Thank You

- Joël VIGREUX

## 2.8.0 (2025-11-04)

### 🚀 Features

- **ui-react:** enhance `FabMenu` transition handling with overflow visibility ([4fcde60](https://github.com/Udixio/UI/commit/4fcde60))

### ❤️ Thank You

- Joël VIGREUX

## 2.7.0 (2025-11-03)

### 🚀 Features

- **ui-react, docs:** refine color handling and enhance `FabMenu` documentation ([a1d83fc](https://github.com/Udixio/UI/commit/a1d83fc))
- **ui-react:** enhance `FabMenu` with `AnimatePresence` and improved motion logic ([bea652d](https://github.com/Udixio/UI/commit/bea652d))
- **ui-react:** enhance `FabMenu` with customizable transitions ([e36dfc9](https://github.com/Udixio/UI/commit/e36dfc9))
- **ui-react, docs:** enhance `FabMenu` with motion support and update documentation ([7833a1c](https://github.com/Udixio/UI/commit/7833a1c))
- **ui-react:** introduce `FabMenu` component with enhanced button variants and menu styling ([286f9be](https://github.com/Udixio/UI/commit/286f9be))
- **ui-react, plugins-tailwind:** migrate to `State` component for unified state handling ([92996bc](https://github.com/Udixio/UI/commit/92996bc))
- **ui-react:** replace `RippleEffect` with `State` component for consistent state management ([c876cf6](https://github.com/Udixio/UI/commit/c876cf6))
- **ui-react, plugins-tailwind:** enhance `State` component and streamline state utilities ([0e1858a](https://github.com/Udixio/UI/commit/0e1858a))
- **ui-react:** add `State` component with dynamic styling support ([900d9b0](https://github.com/Udixio/UI/commit/900d9b0))
- **ui-react:** integrate `useClassNames` for consistent and reusable styles ([577e05f](https://github.com/Udixio/UI/commit/577e05f))
- **ui-react:** introduce `useClassNames` hook and update button styles integration ([f7a9936](https://github.com/Udixio/UI/commit/f7a9936))

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.4.0

### ❤️ Thank You

- Joël VIGREUX

## 2.6.0 (2025-10-25)

### 🚀 Features

- **ui-react:** enhance `AnimateOnScroll` with directional scroll detection and refined flag handling ([fb1e2e8](https://github.com/Udixio/UI/commit/fb1e2e8))
- **ui-react:** refactor Carousel logic for dynamic width and item visibility adjustments ([3292d4c](https://github.com/Udixio/UI/commit/3292d4c))

### 🩹 Fixes

- **ui-react:** refine Carousel width calculation and logging ([6d0b2e2](https://github.com/Udixio/UI/commit/6d0b2e2))
- **ui-react:** optimize width calculation and improve Carousel item handling ([6f2d7c2](https://github.com/Udixio/UI/commit/6f2d7c2))
- **ui-react:** add onMetricsChange prop and simplify Carousel logic ([1a9ac6f](https://github.com/Udixio/UI/commit/1a9ac6f))

### ❤️ Thank You

- Joël VIGREUX

## 2.5.2 (2025-10-23)

### 🩹 Fixes

- **ui-react:** remove redundant animation run attribute check ([25c7b65](https://github.com/Udixio/UI/commit/25c7b65))

### ❤️ Thank You

- Joël VIGREUX

## 2.5.1 (2025-10-23)

### 🩹 Fixes

- **ui-react:** add animation lifecycle listeners to `AnimateOnScroll` ([18da79e](https://github.com/Udixio/UI/commit/18da79e))

### ❤️ Thank You

- Joël VIGREUX

## 2.5.0 (2025-10-23)

### 🚀 Features

- **carousel:** add live metrics support and restore centering logic ([c0e57df](https://github.com/Udixio/UI/commit/c0e57df))
- **carousel:** add smooth scroll animation with framer-motion ([8ddf506](https://github.com/Udixio/UI/commit/8ddf506))
- **markdown:** add markdown renderer with class map support and HTML sanitization ([0ab4ae4](https://github.com/Udixio/UI/commit/0ab4ae4))
- **carousel:** improve dynamic item width calculation and enhance responsiveness ([0363f14](https://github.com/Udixio/UI/commit/0363f14))
- **carousel:** enhance `CarouselItem` width behavior and add controlled scroll progress ([fea2674](https://github.com/Udixio/UI/commit/fea2674))
- **carousel:** add controlled `index` prop and example with navigation buttons ([2179cbc](https://github.com/Udixio/UI/commit/2179cbc))
- **styles, carousel:** implement customizable themes and enhanced accessibility ([548af98](https://github.com/Udixio/UI/commit/548af98))

### 🩹 Fixes

- **ui-react:** simplify shape transformation logic in icon-button styles ([1766174](https://github.com/Udixio/UI/commit/1766174))
- **slider:** add relative positioning to handle for improved style control ([b4cc12f](https://github.com/Udixio/UI/commit/b4cc12f))

### ❤️ Thank You

- Joël VIGREUX

## 2.4.3 (2025-10-17)

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.3.7
- Updated @udixio/theme to 2.1.2

## 2.4.2 (2025-10-17)

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.3.6
- Updated @udixio/theme to 2.1.1

## 2.4.1 (2025-10-17)

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.3.5

## 2.4.0 (2025-10-17)

### 🚀 Features

- **theme:** update variant handling and enhance `UdixioVariant` support ([e413d3d](https://github.com/Udixio/UI/commit/e413d3d))

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.3.4
- Updated @udixio/theme to 2.1.0

### ❤️ Thank You

- Joël VIGREUX

## 2.3.3 (2025-10-16)

### 🩹 Fixes

- **animation:** refine scroll-driven animations logic and improve utility functions ([9c84c83](https://github.com/Udixio/UI/commit/9c84c83))

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.3.3

### ❤️ Thank You

- Joël VIGREUX

## 2.3.2 (2025-10-16)

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.3.2

## 2.3.1 (2025-10-16)

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.3.1

## 2.3.0 (2025-10-16)

### 🚀 Features

- **animations:** add customizable easing functions for smooth scroll effect ([98959d1](https://github.com/Udixio/UI/commit/98959d1))

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.3.0

### ❤️ Thank You

- Joël VIGREUX

## 2.2.0 (2025-10-16)

### 🚀 Features

- **animation:** add `animateOnScroll` alias for `initAnimateOnScroll` ([558876c](https://github.com/Udixio/UI/commit/558876c))

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.2.0

### ❤️ Thank You

- Joël VIGREUX

## 2.1.0 (2025-10-16)

### 🚀 Features

- **animation:** refactor and simplify `AnimateOnScroll` initialization and handling ([ad68d1f](https://github.com/Udixio/UI/commit/ad68d1f))

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.1.0

### ❤️ Thank You

- Joël VIGREUX

# 2.0.0 (2025-10-15)

### 🚀 Features

- **animation:** rename classes and refine scroll-driven animations ([414a875](https://github.com/Udixio/UI/commit/414a875))
- **animation:** update animation class names and refine scroll behavior ([54688c3](https://github.com/Udixio/UI/commit/54688c3))
- **animation:** enhance dependency handling and refine utility updates ([aa91136](https://github.com/Udixio/UI/commit/aa91136))
- **animation:** enhance state handling and optimize utility usage ([1f134b4](https://github.com/Udixio/UI/commit/1f134b4))
- **ui:** simplify SmoothScroll transition props and remove debug logs ([14caaba](https://github.com/Udixio/UI/commit/14caaba))
- **ui:** refactor SmoothScroll to replace useSpring with animate for smoother transitions ([b85e8f7](https://github.com/Udixio/UI/commit/b85e8f7))
- **ui:** adjust SmoothScroll transition dynamics and enhance debug support ([5a16e60](https://github.com/Udixio/UI/commit/5a16e60))
- **ui:** enhance SmoothScroll with spring-based motion and optimize scroll handling ([d02ed31](https://github.com/Udixio/UI/commit/d02ed31))
- **ui:** refactor SmoothScroll and BlockScroll for improved scroll handling ([ed225e7](https://github.com/Udixio/UI/commit/ed225e7))
- **ui:** refactor SmoothScroll and BlockScroll for streamlined scroll handling ([137e173](https://github.com/Udixio/UI/commit/137e173))
- **ui:** replace SmoothScroll with BlockScroll effect for improved scroll intent handling ([00fbd60](https://github.com/Udixio/UI/commit/00fbd60))
- **ui:** improve SmoothScroll effect with customizable transitions ([13b5b6a](https://github.com/Udixio/UI/commit/13b5b6a))
- **ui:** enhance smooth scroll effect and integrate into layout ([d5bc1ac](https://github.com/Udixio/UI/commit/d5bc1ac))
- **ui:** refactor animation utilities and remove redundant exit animations ([d7719cb](https://github.com/Udixio/UI/commit/d7719cb))
- **ui:** migrate `AnimateOnScroll` to use customizable prefix for animation utilities ([8ac82fd](https://github.com/Udixio/UI/commit/8ac82fd))
- **ui:** enhance AnimateOnScroll thresholds and refine animation compatibility ([e652317](https://github.com/Udixio/UI/commit/e652317))
- **ui:** refine animations and Tailwind plugin for better customization ([62ad9bf](https://github.com/Udixio/UI/commit/62ad9bf))
- **ui:** remove legacy JS-based scroll animations and refine scroll-driven components ([d098430](https://github.com/Udixio/UI/commit/d098430))
- **ui:** enhance scroll animations with fallback and Tailwind integration ([b5bec58](https://github.com/Udixio/UI/commit/b5bec58))
- **ui:** add AnimateOnScrollFallback for JS-based scroll animations ([f99eca0](https://github.com/Udixio/UI/commit/f99eca0))
- **ui:** add Animate component ([b69694a](https://github.com/Udixio/UI/commit/b69694a))
- **docs:** add API documentation and improve components layout ([bbe090f](https://github.com/Udixio/UI/commit/bbe090f))
- **styles:** enhance FAB styling and simplify class application ([72967d4](https://github.com/Udixio/UI/commit/72967d4))
- **theme:** add tone adjustment calculation and improve contrast handling ([3546f05](https://github.com/Udixio/UI/commit/3546f05))
- **theme:** refactor color utilities and update configuration ([177e68d](https://github.com/Udixio/UI/commit/177e68d))
- **theme:** streamline color management and refactor configuration ([b1b1211](https://github.com/Udixio/UI/commit/b1b1211))
- **theme:** introduce ThemePicker component and enhance theme configuration ([3d3d637](https://github.com/Udixio/UI/commit/3d3d637))

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 2.0.0
- Updated @udixio/theme to 2.0.0

### ❤️ Thank You

- Joël VIGREUX

## 1.6.3 (2025-09-04)

### 🩹 Fixes

- change theme variant and remove free-brands-svg-icons ([b5f5468](https://github.com/Udixio/UI/commit/b5f5468))

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 1.7.2
- Updated @udixio/theme to 1.3.0

### ❤️ Thank You

- Joël VIGREUX

## 1.6.2 (2025-08-31)

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 1.7.1

## 1.6.1 (2025-08-31)

### 🩹 Fixes

- **ui-react:** rename `SlideSheet` to `SideSheet` and update associated files ([9cc5293](https://github.com/Udixio/UI/commit/9cc5293))

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 1.7.0

### ❤️ Thank You

- Joël VIGREUX

## 1.6.0 (2025-08-29)

### 🚀 Features

- **ui-react:** add SlideSheet component with styles, interface, and stories ([b9d493c](https://github.com/Udixio/UI/commit/b9d493c))
- **theme:** add `onLoad` callback and enhance theme update logic ([7778504](https://github.com/Udixio/UI/commit/7778504))

### 🩹 Fixes

- **ui-react:** remove error state and replace with exception handling in ThemeProvider ([b8087e4](https://github.com/Udixio/UI/commit/b8087e4))

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 1.6.0

### ❤️ Thank You

- Joël VIGREUX

## 1.5.0 (2025-08-28)

### 🚀 Features

- **theme:** add throttling to color updates in `ThemeProvider` ([1886b68](https://github.com/Udixio/UI/commit/1886b68))
- **tailwind:** enhance browser integration with direct CSS compilation ([ac2caad](https://github.com/Udixio/UI/commit/ac2caad))

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 1.5.0

### ❤️ Thank You

- Joël VIGREUX

## 1.4.0 (2025-08-27)

### 🚀 Features

- **ui-react:** add `clsx` dependency for enhanced className handling ([53e2a28](https://github.com/Udixio/UI/commit/53e2a28))
- **theme, tailwind, ui-react:** update package entries and async plugin resolution ([be9c65c](https://github.com/Udixio/UI/commit/be9c65c))
- **tailwind:** split browser and node-specific logic with updated exports ([5335caa](https://github.com/Udixio/UI/commit/5335caa))
- **theme, ui-react, tailwind:** introduce node polyfills and improve async support ([f5c816a](https://github.com/Udixio/UI/commit/f5c816a))
- **ui-react:** replace `udixioVite` with `vitePlugin` in Vite config and clean up CSS file ([1abc885](https://github.com/Udixio/UI/commit/1abc885))
- integrate `rollup-plugin-visualizer` into Vite configs ([c92311a](https://github.com/Udixio/UI/commit/c92311a))
- **theme:** simplify loader utilities and remove legacy adapters ([781847e](https://github.com/Udixio/UI/commit/781847e))

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 1.4.0
- Updated @udixio/theme to 1.2.0

### ❤️ Thank You

- Joël VIGREUX

## 1.3.0 (2025-08-25)

### 🚀 Features

- **doc:** refactor navigation and layout structure for consistency ([644c21a](https://github.com/Udixio/UI/commit/644c21a))

### 🩹 Fixes

- **ui-react:** update `NavigationRailItem` animation handling ([0ed4606](https://github.com/Udixio/UI/commit/0ed4606))

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 1.3.0
- Updated @udixio/theme to 1.1.0

### ❤️ Thank You

- Joël VIGREUX

## 1.2.0 (2025-08-23)

### 🚀 Features

- **ui-react:** introduce `Icon` type and update `Icon` component interface ([ea01bfb](https://github.com/Udixio/UI/commit/ea01bfb))
- **ui-react:** replace `IconDefinition` with `Icon` in component interfaces ([819ebe1](https://github.com/Udixio/UI/commit/819ebe1))
- **ui-react:** enhance `Icon` component to support multiple icon types ([86b1c58](https://github.com/Udixio/UI/commit/86b1c58))

### 🩹 Fixes

- **ui-react:** improve readability in `navigation-rail-item.style.ts` ([a7098eb](https://github.com/Udixio/UI/commit/a7098eb))

### ❤️ Thank You

- Joël VIGREUX

## 1.1.0 (2025-08-22)

### 🚀 Features

- **ui-react:** add `disableTextMargins` prop to Button component ([ed0600b](https://github.com/Udixio/UI/commit/ed0600b))

### ❤️ Thank You

- Joël VIGREUX

## 1.0.1 (2025-08-22)

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 1.2.1

# 1.0.0 (2025-08-22)

### 🚀 Features

- **ui-react:** improve progress indicator styles and visibility logic ([b5c908b](https://github.com/Udixio/UI/commit/b5c908b))
- ⚠️ **ui-react:** enhance components with `children` support and refine accessibility ([d8626a5](https://github.com/Udixio/UI/commit/d8626a5))

### 🩹 Fixes

- ⚠️ **ui-react:** remove redundant variant assignment in Button component ([62a124f](https://github.com/Udixio/UI/commit/62a124f))

### ⚠️ Breaking Changes

- **ui-react:** The `filledTonal` variant behavior has been modified in the Button component. If you were relying on the previous redundant assignment logic, update your implementation to ensure consistent styling behavior.
- **ui-react:** The `ariaLabel` prop has been replaced with `label` across all components (`Button`, `IconButton`, `Fab`, etc.) for better accessibility compliance. Update your components to use `label` instead of `ariaLabel`. Additionally, `Snackbar` component's `supportingText` prop has been renamed to `message`.

### ❤️ Thank You

- Joël VIGREUX

## 0.1.2 (2025-08-05)

### 🩹 Fixes

- dependencies package ([a04c368](https://github.com/Udixio/UI/commit/a04c368))

### ❤️ Thank You

- Joël VIGREUX

## 0.1.1 (2025-08-04)

### 🩹 Fixes

- dependencies pakcage ([9feff43](https://github.com/Udixio/UI/commit/9feff43))
- dependencies pakcage ([afa3009](https://github.com/Udixio/UI/commit/afa3009))

### ❤️ Thank You

- Joël VIGREUX

## 0.4.3 (2025-07-25)

### 🩹 Fixes

- add `types` field to package exports and correct file extensions ([6b8ce9c](https://github.com/Udixio/UI/commit/6b8ce9c))

### 🧱 Updated Dependencies

- Updated tailwind to 0.5.3
- Updated theme to 0.5.3

### ❤️ Thank You

- Joël VIGREUX

## 0.4.2 (2025-07-25)

### 🧱 Updated Dependencies

- Updated tailwind to 0.5.2
- Updated theme to 0.5.2

## 0.4.1 (2025-07-25)

### 🧱 Updated Dependencies

- Updated tailwind to 0.5.1
- Updated theme to 0.5.1

## 0.4.0 (2025-07-25)

### 🚀 Features

- **theme:** migrate build system from Rollup to Vite for improved performance and configuration ([3f33657](https://github.com/Udixio/UI/commit/3f33657))

### 🧱 Updated Dependencies

- Updated tailwind to 0.5.0
- Updated theme to 0.5.0

### ❤️ Thank You

- Joël VIGREUX

## 0.3.11 (2025-07-25)

### 🩹 Fixes

- **dependencies:** update `pnpm-lock.yaml` for consistency and compatibility ([e6dfc9d](https://github.com/Udixio/UI/commit/e6dfc9d))

### 🧱 Updated Dependencies

- Updated tailwind to 0.4.1
- Updated theme to 0.4.2

### ❤️ Thank You

- Joël VIGREUX

## 0.3.10 (2025-07-25)

### 🧱 Updated Dependencies

- Updated tailwind to 0.4.0

## 0.3.9 (2025-07-25)

### 🧱 Updated Dependencies

- Updated tailwind to 0.3.7

## 0.3.8 (2025-07-25)

### 🩹 Fixes

- **dependencies:** update `pnpm-lock.yaml` for consistent dependency versions ([5dee7f3](https://github.com/Udixio/UI/commit/5dee7f3))

### ❤️ Thank You

- Joël VIGREUX

## 0.3.7 (2025-07-25)

### 🩹 Fixes

- **ui-react:** update build config to improve module compatibility ([a6de1ee](https://github.com/Udixio/UI/commit/a6de1ee))

### ❤️ Thank You

- Joël VIGREUX

## 0.3.6 (2025-07-25)

### 🧱 Updated Dependencies

- Updated tailwind to 0.3.6

## 0.3.5 (2025-07-25)

### 🧱 Updated Dependencies

- Updated tailwind to 0.3.5
- Updated theme to 0.4.1

## 0.3.4 (2025-07-25)

### 🩹 Fixes

- **theme:** switch to ES module exports and adjust package type ([7314ded](https://github.com/Udixio/UI/commit/7314ded))

### 🧱 Updated Dependencies

- Updated tailwind to 0.3.4
- Updated theme to 0.4.0

### ❤️ Thank You

- Joël VIGREUX

## 0.3.3 (2025-07-24)

### 🩹 Fixes

- **theme:** improve Tailwind CSS import handling in plugin ([f7c7f3a](https://github.com/Udixio/UI/commit/f7c7f3a))

### 🧱 Updated Dependencies

- Updated tailwind to 0.3.3
- Updated theme to 0.3.2

### ❤️ Thank You

- Joël VIGREUX

## 0.3.2 (2025-07-24)

### 🧱 Updated Dependencies

- Updated tailwind to 0.3.2
- Updated theme to 0.3.1

## 0.3.1 (2025-07-24)

### 🧱 Updated Dependencies

- Updated tailwind to 0.3.1

## 0.3.0 (2025-07-24)

### 🚀 Features

- **package:** add `publishConfig` to package.json for public npm publishing ([40307c0](https://github.com/Udixio/UI/commit/40307c0))

### 🧱 Updated Dependencies

- Updated tailwind to 0.3.0
- Updated theme to 0.3.0

### ❤️ Thank You

- Joël VIGREUX

## 0.2.0 (2025-07-24)

### 🚀 Features

- **package:** add `repository` field to package.json files ([a05ca80](https://github.com/Udixio/UI/commit/a05ca80))

### 🧱 Updated Dependencies

- Updated tailwind to 0.2.0
- Updated theme to 0.2.0

### ❤️ Thank You

- Joël VIGREUX

## 0.1.0 (2025-07-24)

### 🚀 Features

- **theme, ui-react, tailwind:** enhance dependencies, Jest config, and Button component ([04e1d00](https://github.com/Udixio/UI/commit/04e1d00))
- **ui-react:** add `cursor-pointer` to interactive components and fix formatting issues ([cc499c4](https://github.com/Udixio/UI/commit/cc499c4))
- **ui-react:** update ripple effect to use modern color mix function ([d721f83](https://github.com/Udixio/UI/commit/d721f83))
- **ui-react:** replace FontAwesomeIcon with custom SVG rendering in Icon component ([8414c2f](https://github.com/Udixio/UI/commit/8414c2f))
- **theme:** integrate new utilities and refine Tailwind plugin configuration ([3f4152e](https://github.com/Udixio/UI/commit/3f4152e))
- **theme:** improve dark mode support and streamline color management ([7b72e9d](https://github.com/Udixio/UI/commit/7b72e9d))
- **theme:** enhance Tailwind plugin with createOrUpdateFile utility ([4316f58](https://github.com/Udixio/UI/commit/4316f58))
- **theme:** enhance Tailwind plugin with file content validation ([77aa702](https://github.com/Udixio/UI/commit/77aa702))
- **theme:** simplify Tailwind plugin setup and enhance color management ([a10657f](https://github.com/Udixio/UI/commit/a10657f))
- **theme:** refactor Tailwind plugin setup and clean up dependencies ([2468c56](https://github.com/Udixio/UI/commit/2468c56))
- **tailwind:** refactor plugin and integrate theme dependencies ([34501e3](https://github.com/Udixio/UI/commit/34501e3))
- **ui:** improve button styling and enhance Tailwind plugin configuration ([efdeeb0](https://github.com/Udixio/UI/commit/efdeeb0))
- **tailwind:** remove Tailwind library and update dependencies ([bd84038](https://github.com/Udixio/UI/commit/bd84038))
- **ui-react:** reintroduce TailwindCSS with Vite plugin and enhance Storybook setup ([c1a1637](https://github.com/Udixio/UI/commit/c1a1637))
- **ui-react:** add Storybook support and configure with Vite ([125396b](https://github.com/Udixio/UI/commit/125396b))
- **theme:** add dependencies and update lockfile for new theme module ([d615149](https://github.com/Udixio/UI/commit/d615149))
- **ui-react:** add TailwindCSS support and update styles ([61bbadd](https://github.com/Udixio/UI/commit/61bbadd))
- **build:** add Vite configuration and TypeScript setup for `ui-react` package ([4e04879](https://github.com/Udixio/UI/commit/4e04879))
- **config:** initialize Nx workspace setup ([6204056](https://github.com/Udixio/UI/commit/6204056))

### 🧱 Updated Dependencies

- Updated tailwind to 0.1.0
- Updated theme to 0.1.0

### ❤️ Thank You

- Joël VIGREUX
