# 1.0.0 (2026-12-15)

### 🚀 Features

- **motion:** the presence takes flow, keep or release ([d930d1f7](https://github.com/Udixio/UI/commit/d930d1f7))
- ⚠️  **motion:** a loop plays from its motion alone, and its handle pauses it ([e0630a42](https://github.com/Udixio/UI/commit/e0630a42))
- ⚠️  **ui-angular:** the Motion directive leaves, hides and replays through its attachment ([a7ce5847](https://github.com/Udixio/UI/commit/a7ce5847))
- **ui-angular:** one input per trigger on the Motion directive ([df2d1a47](https://github.com/Udixio/UI/commit/df2d1a47))
- **core,ui-react,ui-angular,ui-svelte:** shared-axis motion for tab panels ([3cd11d6a](https://github.com/Udixio/UI/commit/3cd11d6a))
- **core,tailwind,ui-react,ui-angular,ui-svelte:** scroll affordance for scrollable tabs ([0948b5f4](https://github.com/Udixio/UI/commit/0948b5f4))
- **ui-angular:** the hosts with no box to give are marked none: modal udx-side-sheet, udx-anchor-positioner, udx-context-menu ([5a67d61c](https://github.com/Udixio/UI/commit/5a67d61c))
- ⚠️  **ui:** getBinding() and getMotion() without a kind find what play() without a kind plays ([221770d7](https://github.com/Udixio/UI/commit/221770d7))
- **ui-angular:** the sequence directive's play() returns the choreography's handle, as useMotionSequence's does ([1832c163](https://github.com/Udixio/UI/commit/1832c163))
- **motion:** a swipe that flies out with focus inside moves it to the next neighbour with the same gesture ([b8a769f0](https://github.com/Udixio/UI/commit/b8a769f0))
- ⚠️  **ui:** play(kind?) and state play the first listed motion that is not a presence, in every framework ([36df386f](https://github.com/Udixio/UI/commit/36df386f))
- ⚠️  **motion:** a gesture names its type, not its kind ([5752069e](https://github.com/Udixio/UI/commit/5752069e))
- ⚠️  **motion:** one timing option and one timing grammar for every API ([f612275d](https://github.com/Udixio/UI/commit/f612275d))
- **menu:** open and close the submenu and context menu on the M3 menu motion ([7ff3e931](https://github.com/Udixio/UI/commit/7ff3e931))
- **ui-angular:** Button forwards aria-expanded and aria-controls to its native element ([4e8f6fa4](https://github.com/Udixio/UI/commit/4e8f6fa4))
- **ui-angular,ui-svelte:** navigation and tab content stay in the DOM, hidden ([6e2dd834](https://github.com/Udixio/UI/commit/6e2dd834))
- **ui-angular:** udxMotionRestoreFocus passes the focus target to the presence binding ([6b04b353](https://github.com/Udixio/UI/commit/6b04b353))
- **motion:** play motions on SVG elements, with draw and along ([409ba604](https://github.com/Udixio/UI/commit/409ba604))
- **motion:** bind gestures from HTML and the framework adapters ([21227a40](https://github.com/Udixio/UI/commit/21227a40))
- **motion:** bind values and sequences from the framework adapters ([c41b255d](https://github.com/Udixio/UI/commit/c41b255d))
- **motion:** pause loops from HTML and the framework adapters ([fe00714b](https://github.com/Udixio/UI/commit/fe00714b))
- **motion:** share an identity from HTML and the framework adapters ([f5ef55e9](https://github.com/Udixio/UI/commit/f5ef55e9))
- **motion:** take several motions per element in the framework adapters ([ad0b931e](https://github.com/Udixio/UI/commit/ad0b931e))
- **motion:** bind layout motions from HTML and the framework adapters ([8baf33f8](https://github.com/Udixio/UI/commit/8baf33f8))
- **ui-angular:** add the udxMotion directive ([dcf02df9](https://github.com/Udixio/UI/commit/dcf02df9))
- ⚠️  **badge:** drive badge visibility with @udixio/motion ([bfb735e1](https://github.com/Udixio/UI/commit/bfb735e1))
- **ui:** apply the shared reduced-motion policy to switch, slider, progress and search ([fcc1e0ef](https://github.com/Udixio/UI/commit/fcc1e0ef))
- **theme:** share ThemeProvider across frameworks ([5a5b3655](https://github.com/Udixio/UI/commit/5a5b3655))
- **menu:** add nested action menus and refine context menu ([e509afc1](https://github.com/Udixio/UI/commit/e509afc1))
- **split-button:** add Material 3 SplitButton ([f73baa69](https://github.com/Udixio/UI/commit/f73baa69))
- **ui:** add material toolbar ([f9232931](https://github.com/Udixio/UI/commit/f9232931))
- **ui-svelte:** add Slider ([27a76e61](https://github.com/Udixio/UI/commit/27a76e61))
- ⚠️  **ui-angular:** alias native class onto every component root ([ae40bbe3](https://github.com/Udixio/UI/commit/ae40bbe3))
- ⚠️  **ui-angular:** alias native class on TabPanel, whose host is the root ([9f4cac3e](https://github.com/Udixio/UI/commit/9f4cac3e))
- ⚠️  **ui-angular:** alias native class onto the Button root, narrow classes to elements ([a1e56b6d](https://github.com/Udixio/UI/commit/a1e56b6d))
- **badge:** animate showing and hiding with anime.js ([347c5973](https://github.com/Udixio/UI/commit/347c5973))
- ⚠️  **badge:** deliver the Angular badge as a directive, and put it on rail items ([8d89131c](https://github.com/Udixio/UI/commit/8d89131c))
- **badge:** add the Material 3 badge to both frameworks ([0e241b3b](https://github.com/Udixio/UI/commit/0e241b3b))
- ⚠️  **tooltip:** deliver the Angular tooltip as a directive ([992627ca](https://github.com/Udixio/UI/commit/992627ca))
- **release:** enhance release process with atomic tagging and flexible branch support ([fb5791ca](https://github.com/Udixio/UI/commit/fb5791ca))
- **button:** add support for `hasHref` to adjust display style based on link presence ([6a08df79](https://github.com/Udixio/UI/commit/6a08df79))
- **search:** add cross-framework Search component ([1a8b15a4](https://github.com/Udixio/UI/commit/1a8b15a4))
- **fab:** name the icon in a tooltip by default while compact ([18e7d702](https://github.com/Udixio/UI/commit/18e7d702))
- **ui-angular:** add tsconfig references to icons and core packages ([391fff6b](https://github.com/Udixio/UI/commit/391fff6b))
- ⚠️  **fab:** restore the extended label transition and realign the sizes ([2884e56e](https://github.com/Udixio/UI/commit/2884e56e))
- **icon-button:** restore accessible default tooltips ([9bfe6917](https://github.com/Udixio/UI/commit/9bfe6917))

### 🩹 Fixes

- **ui-angular:** the type check knows the motion build flag ([b0606914](https://github.com/Udixio/UI/commit/b0606914))
- **ui-angular:** the server mark walks the box as the engine does ([44e501b7](https://github.com/Udixio/UI/commit/44e501b7))
- **ui-angular:** forward a presence's options with the keys React forwards ([382c763d](https://github.com/Udixio/UI/commit/382c763d))
- **ui-react,ui-angular,ui-svelte:** a presence given a motion field is read as a motion ([4e1906d1](https://github.com/Udixio/UI/commit/4e1906d1))
- **motion:** honour what is asked of a name that lands later ([8635fec2](https://github.com/Udixio/UI/commit/8635fec2))
- **ui-angular:** the server mark waits for the host bindings ([b6cfa592](https://github.com/Udixio/UI/commit/b6cfa592))
- **ui-angular:** the server marks a present presence only where it gives a box ([3e5109ee](https://github.com/Udixio/UI/commit/3e5109ee))
- **motion:** an attachment follows the box swapped under its element with no box ([51668f6d](https://github.com/Udixio/UI/commit/51668f6d))
- **ui-angular:** the gesture TSDoc and the comments on the removed motion input follow the new writing ([8c26dcff](https://github.com/Udixio/UI/commit/8c26dcff))
- **motion:** the group I fixes of step 5c ([15df3a68](https://github.com/Udixio/UI/commit/15df3a68))
- **ui-angular:** the anchor positioner's mount signal is readable by its template ([5d522807](https://github.com/Udixio/UI/commit/5d522807))
- **ui-angular:** keep floating content out of the flow until mounted ([e891d2ea](https://github.com/Udixio/UI/commit/e891d2ea))
- **motion:** find a marked box among the children without :scope ([6974cec0](https://github.com/Udixio/UI/commit/6974cec0))
- **motion,ui-angular:** write the server's presence mark only where a presence of the list takes it ([cfe7eabc](https://github.com/Udixio/UI/commit/cfe7eabc))
- **motion:** a failed trigger takes no kind, and a late failure releases its slot ([797626a9](https://github.com/Udixio/UI/commit/797626a9))
- **motion:** contain a late failure that is not a trigger's ([41c3bc8c](https://github.com/Udixio/UI/commit/41c3bc8c))
- ⚠️  **motion:** contain a failing trigger in the core ([d4028018](https://github.com/Udixio/UI/commit/d4028018))
- **ui-angular:** match the parity titles to the table, and prove the exit ends while connected ([ed62f50e](https://github.com/Udixio/UI/commit/ed62f50e))
- **ui-react,ui-angular,ui-svelte:** create the scroll row only when scrollable ([2c211dd0](https://github.com/Udixio/UI/commit/2c211dd0))
- **core:** close a navigation rail item's gap with its label when the rail collapses ([ad0468fa](https://github.com/Udixio/UI/commit/ad0468fa))
- **core:** let the side sheet and snackbar close labels be set ([d320fce6](https://github.com/Udixio/UI/commit/d320fce6))
- **ui-angular:** keep Search results hidden until they open ([dec08ebf](https://github.com/Udixio/UI/commit/dec08ebf))
- **ui-react,ui-angular,ui-svelte:** a gesture binds the new box when the root of an element with no box is swapped ([c93cd62c](https://github.com/Udixio/UI/commit/c93cd62c))
- **motion:** a split text is cut again when its text changes, and the next play moves the new pieces ([472b040c](https://github.com/Udixio/UI/commit/472b040c))
- **motion:** a play() asked before its motion is defined plays once the definition arrives ([5011be9b](https://github.com/Udixio/UI/commit/5011be9b))
- **core, ui-react, ui-angular, ui-svelte:** a closed side sheet stays hidden whatever width class its panel carries ([acf80542](https://github.com/Udixio/UI/commit/acf80542))
- **ui-react,ui-angular,ui-svelte:** bind a list of motions one per kind ([8bcec2b1](https://github.com/Udixio/UI/commit/8bcec2b1))
- **core, ui-react, ui-angular, ui-svelte:** the checkbox draws its state from the native input ([f985e284](https://github.com/Udixio/UI/commit/f985e284))
- **motion:** a deferred play() replays a reveal, as its binding does ([c85c7f36](https://github.com/Udixio/UI/commit/c85c7f36))
- **motion,ui-react,ui-angular,ui-svelte:** the adapters report a misspelt motion name in development ([8b4fc740](https://github.com/Udixio/UI/commit/8b4fc740))
- **ui-angular,ui-svelte:** udxMotionPresent and present hide the element once its exit has played ([0e5b2a20](https://github.com/Udixio/UI/commit/0e5b2a20))
- **fab-menu:** move focus into the menu only when the trigger opens it ([7b32a2fa](https://github.com/Udixio/UI/commit/7b32a2fa))
- **navigation-rail:** the rail's width animates on its spring instead of jumping to 220 px ([11c49ac9](https://github.com/Udixio/UI/commit/11c49ac9))
- **snackbar:** the close icon takes the inverse tokens of the current scheme ([51fb32d9](https://github.com/Udixio/UI/commit/51fb32d9))
- **ui-react, ui-angular, ui-svelte:** the DatePicker's first render carries no locale- or clock-dependent text ([#418](https://github.com/Udixio/UI/issues/418))
- **ui-angular:** the progress value easing is a class member the template can read ([4e0ae8f0](https://github.com/Udixio/UI/commit/4e0ae8f0))
- **motion:** an element the server marked present binds settled in the core, whatever the framework ([a8f01504](https://github.com/Udixio/UI/commit/a8f01504))
- **ui-angular:** server-rendered presence is not replayed on hydration, and a leaving element releases its binding before it leaves ([5e833609](https://github.com/Udixio/UI/commit/5e833609))
- **ui-angular:** the motion directive hands a presence and a replay to a motion not defined yet ([7f61f292](https://github.com/Udixio/UI/commit/7f61f292))
- **motion:** a value reports rest and target changes, and a time value follows --udx-motion at once ([6e653c95](https://github.com/Udixio/UI/commit/6e653c95))
- **motion:** start a deferred loop paused when it was bound paused ([44e7a742](https://github.com/Udixio/UI/commit/44e7a742))
- **checkbox:** compact layout footprint ([12fc9ef0](https://github.com/Udixio/UI/commit/12fc9ef0))
- **context-menu:** let menu shadow escape popup wrapper ([88095ab7](https://github.com/Udixio/UI/commit/88095ab7))
- **angular:** mark lifecycle hook as type-only ([e95a929e](https://github.com/Udixio/UI/commit/e95a929e))
- **angular:** resolve shared theme build ([4bcdb7b6](https://github.com/Udixio/UI/commit/4bcdb7b6))
- **ci:** preserve Nx release selection for prereleases ([42a2f357](https://github.com/Udixio/UI/commit/42a2f357))
- **ui:** restore toolbar adapter build parity ([eccef39f](https://github.com/Udixio/UI/commit/eccef39f))
- **ui:** align search with material dimensions ([aee66244](https://github.com/Udixio/UI/commit/aee66244))
- **ui-angular:** correct the class-binding limitation docs after the alias sweep ([a505801f](https://github.com/Udixio/UI/commit/a505801f))
- ⚠️  **tooltip:** let a closed surface pass pointers, inherit the anchor's theme, and follow the M3 tokens ([d18d8864](https://github.com/Udixio/UI/commit/d18d8864))
- **badge:** give the Angular string-form classes a target ([efc55a0c](https://github.com/Udixio/UI/commit/efc55a0c))
- **badge:** announce the description as live-region content, not a name ([4db7e989](https://github.com/Udixio/UI/commit/4db7e989))
- **badge:** stop clamping the label, and anchor the examples to icons ([fc758c92](https://github.com/Udixio/UI/commit/fc758c92))
- ⚠️  **chip:** give Angular the selection transition React always had ([1c08bdb6](https://github.com/Udixio/UI/commit/1c08bdb6))
- **state-layer:** guard the removed prop, and stop documenting a dead capability ([8ebd7e99](https://github.com/Udixio/UI/commit/8ebd7e99))
- ⚠️  **state-layer:** let the colour prop win, and stop failing silently ([b876b659](https://github.com/Udixio/UI/commit/b876b659))
- **tooltip:** activate the Angular directive on any content-bearing input ([dbd1214f](https://github.com/Udixio/UI/commit/dbd1214f))
- **search:** align contained results and dismissal ([ccc7c2de](https://github.com/Udixio/UI/commit/ccc7c2de))
- **search:** hide empty Angular results surface ([5d6f694d](https://github.com/Udixio/UI/commit/5d6f694d))
- **fab-menu:** restore synchronized trigger motion ([ff2566b7](https://github.com/Udixio/UI/commit/ff2566b7))
- **button:** keep flex display for links ([73e7f252](https://github.com/Udixio/UI/commit/73e7f252))
- **button:** align edgeAligned tests and docs ([3b088d81](https://github.com/Udixio/UI/commit/3b088d81))
- **button:** set `edgeAligned` default to `false` in React and Angular ([b213761a](https://github.com/Udixio/UI/commit/b213761a))
- **fab:** update default size to "small" in Angular and React implementations ([a318d0bf](https://github.com/Udixio/UI/commit/a318d0bf))
- **chip:** apply Material label-large typography to the chip label ([03834784](https://github.com/Udixio/UI/commit/03834784))
- **repo:** link @udixio/* from the workspace, not the registry ([8330b682](https://github.com/Udixio/UI/commit/8330b682))
- **ui-angular:** typecheck the specs against the real module graph ([38652d61](https://github.com/Udixio/UI/commit/38652d61))
- **ui-react:** emit declarations that resolve to @udixio/core ([48620ec3](https://github.com/Udixio/UI/commit/48620ec3))
- **ui-angular:** annotate types that TS cannot name across pnpm links ([0a4b344b](https://github.com/Udixio/UI/commit/0a4b344b))
- **ui-angular:** pin local dependency versions so the package can be published ([b73420d3](https://github.com/Udixio/UI/commit/b73420d3))
- **tooltip:** restore Material interaction and motion ([090d4eb6](https://github.com/Udixio/UI/commit/090d4eb6))
- **text-field:** align outlined label with leading icon ([0dc1fb1d](https://github.com/Udixio/UI/commit/0dc1fb1d))

### 🔥 Performance

- **ui-react,ui-angular,ui-svelte:** values, sequences and gestures bind through the loaded motion module ([c64da5ee](https://github.com/Udixio/UI/commit/c64da5ee))

### ⚠️  Breaking Changes

- **motion:** a loop plays from its motion alone, and its handle pauses it  ([e0630a42](https://github.com/Udixio/UI/commit/e0630a42))
- **motion:** contain a failing trigger in the core  ([d4028018](https://github.com/Udixio/UI/commit/d4028018))
  a failing trigger no longer makes attach, update,
  setPresent, play or detach throw. The failure is reported in development
  and the element keeps its other triggers.
- **ui-angular:** the Motion directive leaves, hides and replays through its attachment  ([a7ce5847](https://github.com/Udixio/UI/commit/a7ce5847))
  the getter binding is removed. binding(trigger) is the method for a trigger, and the legacy binding of a kind is read with bindingOf(kind?).
- **ui:** getBinding() and getMotion() without a kind find what play() without a kind plays  ([221770d7](https://github.com/Udixio/UI/commit/221770d7))
  getMotion(el) without a kind no longer prefers the presence, and getMotions(el) is in listed order.
- **ui:** play(kind?) and state play the first listed motion that is not a presence, in every framework  ([36df386f](https://github.com/Udixio/UI/commit/36df386f))
- **motion:** a gesture names its type, not its kind  ([5752069e](https://github.com/Udixio/UI/commit/5752069e))
- **motion:** one timing option and one timing grammar for every API  ([f612275d](https://github.com/Udixio/UI/commit/f612275d))
- **badge:** drive badge visibility with @udixio/motion  ([bfb735e1](https://github.com/Udixio/UI/commit/bfb735e1))
  BadgeProps.transition devient motion ; udxBadgeTransition devient udxBadgeMotion
- **ui-angular:** alias native class onto every component root  ([ae40bbe3](https://github.com/Udixio/UI/commit/ae40bbe3))
  the `classes` input of every @udixio/ui-angular component
  no longer accepts a string. Use `class` / `[class]` for the root, and
  `[classes]` with an object or a function for internal elements.
  Directive inputs `udxBadgeClass` and `udxTooltipClass` are unchanged.
- **ui-angular:** alias native class on TabPanel, whose host is the root  ([9f4cac3e](https://github.com/Udixio/UI/commit/9f4cac3e))
- **ui-angular:** alias native class onto the Button root, narrow classes to elements  ([a1e56b6d](https://github.com/Udixio/UI/commit/a1e56b6d))
- **tooltip:** let a closed surface pass pointers, inherit the anchor's theme, and follow the M3 tokens  ([d18d8864](https://github.com/Udixio/UI/commit/d18d8864))
- **badge:** deliver the Angular badge as a directive, and put it on rail items  ([8d89131c](https://github.com/Udixio/UI/commit/8d89131c))
  `udx-badge` is removed in favour of `[udxBadge]`.
- **chip:** give Angular the selection transition React always had  ([1c08bdb6](https://github.com/Udixio/UI/commit/1c08bdb6))
  `StateLayer` no longer accepts `style` in
  @udixio/ui-react; pass `transitionDuration` for the case it served.
- **state-layer:** let the colour prop win, and stop failing silently  ([b876b659](https://github.com/Udixio/UI/commit/b876b659))
  `StateLayer` no longer accepts `children` in
  @udixio/ui-react. Components restyling a Button's surface must declare
  `stateColor`; the `--default-color` CSS variable is no longer read.
- **tooltip:** deliver the Angular tooltip as a directive  ([992627ca](https://github.com/Udixio/UI/commit/992627ca))
  `udx-tooltip` is removed with no alias. Move it onto the
  trigger as `[udxTooltip]` and drop the `target` input.
  Angular suite: 246 passing across 26 suites; ngc template typecheck clean.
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

- Claude Fable 5.2
- Claude Haiku 5.5
- Claude Opus 5
- Claude Opus 5.5
- Joël VIGREUX

## 0.2.2-next.19 (2026-10-25)

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 5.0.1-next.14
- Updated @udixio/theme to 5.0.1-next.12
- Updated @udixio/core to 0.2.2-next.17
- Updated @udixio/icons-rounded-400 to 0.2.2-next.8

## 0.2.2-next.18 (2026-10-23)

### 🩹 Fixes

- **checkbox:** compact layout footprint ([12fc9ef0](https://github.com/Udixio/UI/commit/12fc9ef0))
- **context-menu:** let menu shadow escape popup wrapper ([88095ab7](https://github.com/Udixio/UI/commit/88095ab7))

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 5.0.1-next.13
- Updated @udixio/core to 0.2.2-next.16

### ❤️ Thank You

- Joël VIGREUX

## 0.2.2-next.16 (2026-10-08)

### 🚀 Features

- **theme:** share ThemeProvider across frameworks ([5a5b3655](https://github.com/Udixio/UI/commit/5a5b3655))

### 🩹 Fixes

- **angular:** mark lifecycle hook as type-only ([e95a929e](https://github.com/Udixio/UI/commit/e95a929e))
- **angular:** resolve shared theme build ([4bcdb7b6](https://github.com/Udixio/UI/commit/4bcdb7b6))

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 5.0.1-next.11
- Updated @udixio/theme to 5.0.1-next.11
- Updated @udixio/core to 0.2.2-next.15
- Updated @udixio/icons-rounded-400 to 0.2.2-next.6

### ❤️ Thank You

- Joël VIGREUX

## 0.2.2-next.15 (2026-10-08)

### 🚀 Features

- **menu:** add nested action menus and refine context menu ([e509afc1](https://github.com/Udixio/UI/commit/e509afc1))

### 🧱 Updated Dependencies

- Updated @udixio/core to 0.2.2-next.14

### ❤️ Thank You

- Joël VIGREUX

## 0.2.2-next.13 (2026-09-25)

### 🩹 Fixes

- **ci:** preserve Nx release selection for prereleases ([42a2f357](https://github.com/Udixio/UI/commit/42a2f357))

### 🧱 Updated Dependencies

- Updated @udixio/core to 0.2.2-next.12
- Updated @udixio/icons-rounded-400 to 0.2.2-next.5

### ❤️ Thank You

- Joël VIGREUX

## 0.2.2-next.12 (2026-09-23)

### 🚀 Features

- **ui:** add material toolbar ([f9232931](https://github.com/Udixio/UI/commit/f9232931))

### 🩹 Fixes

- **ui:** restore toolbar adapter build parity ([eccef39f](https://github.com/Udixio/UI/commit/eccef39f))
- **ui:** align search with material dimensions ([aee66244](https://github.com/Udixio/UI/commit/aee66244))

### 🧱 Updated Dependencies

- Updated @udixio/core to 0.2.2-next.11

### ❤️ Thank You

- Joël VIGREUX

## 0.2.2-next.10 (2026-09-18)

### 🧱 Updated Dependencies

- Updated @udixio/core to 0.2.2-next.9
- Updated @udixio/icons-rounded-400 to 0.2.2-next.3

## 0.2.2-next.9 (2026-09-17)

### 🚀 Features

- ⚠️  **ui-angular:** alias native class onto every component root ([ae40bbe3](https://github.com/Udixio/UI/commit/ae40bbe3))
- ⚠️  **ui-angular:** alias native class on TabPanel, whose host is the root ([9f4cac3e](https://github.com/Udixio/UI/commit/9f4cac3e))
- ⚠️  **ui-angular:** alias native class onto the Button root, narrow classes to elements ([a1e56b6d](https://github.com/Udixio/UI/commit/a1e56b6d))

### 🩹 Fixes

- **ui-angular:** correct the class-binding limitation docs after the alias sweep ([a505801f](https://github.com/Udixio/UI/commit/a505801f))

### ⚠️  Breaking Changes

- **ui-angular:** alias native class onto every component root  ([ae40bbe3](https://github.com/Udixio/UI/commit/ae40bbe3))
  the `classes` input of every @udixio/ui-angular component
  no longer accepts a string. Use `class` / `[class]` for the root, and
  `[classes]` with an object or a function for internal elements.
  Directive inputs `udxBadgeClass` and `udxTooltipClass` are unchanged.
- **ui-angular:** alias native class on TabPanel, whose host is the root  ([9f4cac3e](https://github.com/Udixio/UI/commit/9f4cac3e))
- **ui-angular:** alias native class onto the Button root, narrow classes to elements  ([a1e56b6d](https://github.com/Udixio/UI/commit/a1e56b6d))

### 🧱 Updated Dependencies

- Updated @udixio/core to 0.2.2-next.8

### ❤️ Thank You

- Claude Opus 5
- Joël VIGREUX

## 0.2.2-next.7 (2026-08-28)

### 🩹 Fixes

- **search:** align contained results and dismissal ([ccc7c2de](https://github.com/Udixio/UI/commit/ccc7c2de))

### 🧱 Updated Dependencies

- Updated @udixio/core to 0.2.2-next.6

### ❤️ Thank You

- Joël VIGREUX

## 0.2.2-next.6 (2026-08-27)

### 🩹 Fixes

- **search:** hide empty Angular results surface ([5d6f694d](https://github.com/Udixio/UI/commit/5d6f694d))

### ❤️ Thank You

- Joël VIGREUX

## 0.2.2-next.5 (2026-08-27)

### 🩹 Fixes

- **fab-menu:** restore synchronized trigger motion ([ff2566b7](https://github.com/Udixio/UI/commit/ff2566b7))

### 🧱 Updated Dependencies

- Updated @udixio/core to 0.2.2-next.5

### ❤️ Thank You

- Joël VIGREUX

## 0.2.2-next.4 (2026-08-26)

### 🩹 Fixes

- **button:** keep flex display for links ([73e7f252](https://github.com/Udixio/UI/commit/73e7f252))

### 🧱 Updated Dependencies

- Updated @udixio/core to 0.2.2-next.4

### ❤️ Thank You

- Joël VIGREUX

## 0.2.2-next.3 (2026-08-24)

### 🚀 Features

- **release:** enhance release process with atomic tagging and flexible branch support ([fb5791ca](https://github.com/Udixio/UI/commit/fb5791ca))
- **button:** add support for `hasHref` to adjust display style based on link presence ([6a08df79](https://github.com/Udixio/UI/commit/6a08df79))
- **search:** add cross-framework Search component ([1a8b15a4](https://github.com/Udixio/UI/commit/1a8b15a4))

### 🩹 Fixes

- **button:** align edgeAligned tests and docs ([3b088d81](https://github.com/Udixio/UI/commit/3b088d81))
- **button:** set `edgeAligned` default to `false` in React and Angular ([b213761a](https://github.com/Udixio/UI/commit/b213761a))
- **fab:** update default size to "small" in Angular and React implementations ([a318d0bf](https://github.com/Udixio/UI/commit/a318d0bf))

### 🧱 Updated Dependencies

- Updated @udixio/core to 0.2.2-next.3
- Updated @udixio/icons-rounded-400 to 0.2.2-next.2

### ❤️ Thank You

- Joël VIGREUX

## 0.2.2-next.1 (2026-08-16)

### 🩹 Fixes

- **ui-angular:** pin local dependency versions so the package can be published ([b73420d3](https://github.com/Udixio/UI/commit/b73420d3))

### 🧱 Updated Dependencies

- Updated @udixio/core to 0.2.2-next.1
- Updated @udixio/icons-rounded-400 to 0.2.2-next.0

### ❤️ Thank You

- Claude Opus 5
- Joël VIGREUX

## 0.2.2-next.0 (2026-08-13)

### 🚀 Features

- **icon-button:** restore accessible default tooltips ([9bfe6917](https://github.com/Udixio/UI/commit/9bfe6917))

### 🩹 Fixes

- **tooltip:** restore Material interaction and motion ([090d4eb6](https://github.com/Udixio/UI/commit/090d4eb6))
- **text-field:** align outlined label with leading icon ([0dc1fb1d](https://github.com/Udixio/UI/commit/0dc1fb1d))

### 🧱 Updated Dependencies

- Updated @udixio/core to 0.2.2-next.0

### ❤️ Thank You

- Joël VIGREUX

## 0.2.1 (2026-08-11)

### 🩹 Fixes

- **release:** add repository field so provenance verification passes ([60834f4d](https://github.com/Udixio/UI/commit/60834f4d))

### 🧱 Updated Dependencies

- Updated @udixio/core to 0.2.1

### ❤️ Thank You

- Claude Sonnet 5
- Joël VIGREUX

## 0.2.0 (2026-08-11)

### 🩹 Fixes

- **release:** resolve workspace:* for ui-angular's dist manifest too ([7697a100](https://github.com/Udixio/UI/commit/7697a100))

### 🧱 Updated Dependencies

- Updated @udixio/core to 0.2.0
- Updated @udixio/icons-rounded-400 to 0.2.1

### ❤️ Thank You

- Claude Sonnet 5
- Joël VIGREUX

## 0.1.1 (2026-08-10)

### 🩹 Fixes

- **release:** make @udixio/core and @udixio/ui-angular publishable ([95a1af3a](https://github.com/Udixio/UI/commit/95a1af3a))

### 🧱 Updated Dependencies

- Updated @udixio/core to 0.1.1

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
- ⚠️  **card:** stabilize cross-framework API ([6f40ca1d](https://github.com/Udixio/UI/commit/6f40ca1d))
- ⚠️  **icon-button,fab,fab-menu:** stabilize cross-framework API ([e387c06c](https://github.com/Udixio/UI/commit/e387c06c))
- ⚠️  **button:** stabilize cross-framework API ([32434571](https://github.com/Udixio/UI/commit/32434571))
- standardize multiframework API documentation ([558fc406](https://github.com/Udixio/UI/commit/558fc406))
- unify multi-framework docs and component states ([5348bfcf](https://github.com/Udixio/UI/commit/5348bfcf))
- **ui-angular:** add createStyle signal primitive ([eee1403d](https://github.com/Udixio/UI/commit/eee1403d))
- **ui-angular:** minimal Button consuming @udixio/core ([d4064b8e](https://github.com/Udixio/UI/commit/d4064b8e))
- add @udixio/ui-angular publishable library ([eaf11ac3](https://github.com/Udixio/UI/commit/eaf11ac3))

### 🩹 Fixes

- **date-picker:** redesign DatePicker, add Angular adapter, share Icon interface ([17e6aa91](https://github.com/Udixio/UI/commit/17e6aa91))
- **text-field:** redesign TextField, add Angular adapter, add extensible mask prop ([801799ef](https://github.com/Udixio/UI/commit/801799ef))
- **tooltip:** redesign Tooltip/AnchorPositioner, add Angular adapter, drop motion/react ([d0e708c6](https://github.com/Udixio/UI/commit/d0e708c6))
- **switch:** redesign Switch, add Angular adapter, Anime.js tween thumb animation ([17c45a32](https://github.com/Udixio/UI/commit/17c45a32))
- **tabs:** redesign Tab family, add Angular adapter, shared Motion animation ([a7cabe1c](https://github.com/Udixio/UI/commit/a7cabe1c))
- **side-sheet:** add Angular adapter, controlled open contract, shared Motion animation ([2f000266](https://github.com/Udixio/UI/commit/2f000266))
- **snackbar:** add Angular adapter, controlled open contract, shared Motion animation ([0fc0cf9c](https://github.com/Udixio/UI/commit/0fc0cf9c))
- **button:** stop rendering <div> inside native <button> elements ([3d25c5ea](https://github.com/Udixio/UI/commit/3d25c5ea))
- **slider:** add Angular adapter, controlled contract, shared drag/animation ([1ba1dba4](https://github.com/Udixio/UI/commit/1ba1dba4))
- **navigation-rail:** stop labels flashing double before hydration ([5cc44676](https://github.com/Udixio/UI/commit/5cc44676))
- **navigation-rail:** build Angular parity, fix controlled/key/a11y defects, share Motion animation ([130eae26](https://github.com/Udixio/UI/commit/130eae26))
- **progress-indicator:** add Angular adapter, wire ARIA, fix animation defects ([07c82ad4](https://github.com/Udixio/UI/commit/07c82ad4))
- **carousel:** stop the controlled-index echo from fighting free scroll ([6b78530e](https://github.com/Udixio/UI/commit/6b78530e))
- **carousel-angular:** stop recreating controllers on every resize ([aead4c4f](https://github.com/Udixio/UI/commit/aead4c4f))
- **carousel-angular:** stop breaking the flex layout via display:contents ([6ada6e82](https://github.com/Udixio/UI/commit/6ada6e82))
- **carousel-angular:** drop non-item projected content (PARITY-DOM-001) ([aee7065b](https://github.com/Udixio/UI/commit/aee7065b))
- **fab-menu:** restore motion and examples ([29aae7f4](https://github.com/Udixio/UI/commit/29aae7f4))
- **button:** finalize cross-framework component ([0d1ee417](https://github.com/Udixio/UI/commit/0d1ee417))
- **review:** conform React Button style call and soften Angular doc comment ([55ef5d96](https://github.com/Udixio/UI/commit/55ef5d96))

### ⚠️  Breaking Changes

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

### 🧱 Updated Dependencies

- Updated @udixio/core to 0.1.0
- Updated @udixio/icons-rounded-400 to 0.2.0

### ❤️ Thank You

- Claude Opus 4.8
- Claude Sonnet 5
- Joël VIGREUX