# 1.0.0 (2026-12-15)

### 🚀 Features

- **motion:** the presence takes flow, keep or release ([d930d1f7](https://github.com/Udixio/UI/commit/d930d1f7))
- ⚠️  **motion:** a loop plays from its motion alone, and its handle pauses it ([e0630a42](https://github.com/Udixio/UI/commit/e0630a42))
- **ui-svelte:** transition:presence and present follow the attachment ([258cd04c](https://github.com/Udixio/UI/commit/258cd04c))
- **ui-svelte:** motion(what, live) takes every trigger and the target ([d730f01e](https://github.com/Udixio/UI/commit/d730f01e))
- **core,ui-react,ui-angular,ui-svelte:** shared-axis motion for tab panels ([3cd11d6a](https://github.com/Udixio/UI/commit/3cd11d6a))
- **core,tailwind,ui-react,ui-angular,ui-svelte:** scroll affordance for scrollable tabs ([0948b5f4](https://github.com/Udixio/UI/commit/0948b5f4))
- **motion:** Svelte attaches without an entry over page content ([218b4862](https://github.com/Udixio/UI/commit/218b4862))
- **ui-svelte:** a ContextMenu's root has no box to give, and transition:presence leaves a reserved presence alone ([92b0c441](https://github.com/Udixio/UI/commit/92b0c441))
- ⚠️  **ui:** getBinding() and getMotion() without a kind find what play() without a kind plays ([221770d7](https://github.com/Udixio/UI/commit/221770d7))
- **motion:** a swipe that flies out with focus inside moves it to the next neighbour with the same gesture ([b8a769f0](https://github.com/Udixio/UI/commit/b8a769f0))
- ⚠️  **ui:** play(kind?) and state play the first listed motion that is not a presence, in every framework ([36df386f](https://github.com/Udixio/UI/commit/36df386f))
- ⚠️  **motion:** a gesture names its type, not its kind ([5752069e](https://github.com/Udixio/UI/commit/5752069e))
- ⚠️  **motion:** one timing option and one timing grammar for every API ([f612275d](https://github.com/Udixio/UI/commit/f612275d))
- **menu:** open and close the submenu and context menu on the M3 menu motion ([7ff3e931](https://github.com/Udixio/UI/commit/7ff3e931))
- **ui-angular,ui-svelte:** navigation and tab content stay in the DOM, hidden ([6e2dd834](https://github.com/Udixio/UI/commit/6e2dd834))
- **ui-svelte:** the motion attachment passes restoreFocus to the presence binding ([857ecb59](https://github.com/Udixio/UI/commit/857ecb59))
- **motion:** play motions on SVG elements, with draw and along ([409ba604](https://github.com/Udixio/UI/commit/409ba604))
- **motion:** bind gestures from HTML and the framework adapters ([21227a40](https://github.com/Udixio/UI/commit/21227a40))
- **motion:** bind values and sequences from the framework adapters ([c41b255d](https://github.com/Udixio/UI/commit/c41b255d))
- **motion:** pause loops from HTML and the framework adapters ([fe00714b](https://github.com/Udixio/UI/commit/fe00714b))
- **motion:** share an identity from HTML and the framework adapters ([f5ef55e9](https://github.com/Udixio/UI/commit/f5ef55e9))
- **motion:** take several motions per element in the framework adapters ([ad0b931e](https://github.com/Udixio/UI/commit/ad0b931e))
- **motion:** bind layout motions from HTML and the framework adapters ([8baf33f8](https://github.com/Udixio/UI/commit/8baf33f8))
- **ui-svelte:** add the motion attachment and presence transition ([e64bf48a](https://github.com/Udixio/UI/commit/e64bf48a))
- ⚠️  **badge:** drive badge visibility with @udixio/motion ([bfb735e1](https://github.com/Udixio/UI/commit/bfb735e1))
- **ui:** apply the shared reduced-motion policy to switch, slider, progress and search ([fcc1e0ef](https://github.com/Udixio/UI/commit/fcc1e0ef))
- **theme:** share ThemeProvider across frameworks ([5a5b3655](https://github.com/Udixio/UI/commit/5a5b3655))
- **menu:** add nested action menus and refine context menu ([e509afc1](https://github.com/Udixio/UI/commit/e509afc1))
- **split-button:** add Material 3 SplitButton ([f73baa69](https://github.com/Udixio/UI/commit/f73baa69))
- **ui:** add material toolbar ([f9232931](https://github.com/Udixio/UI/commit/f9232931))
- complete Svelte 5 component rollout ([d4130c57](https://github.com/Udixio/UI/commit/d4130c57))
- **ui-svelte:** add TextField ([8447a9e7](https://github.com/Udixio/UI/commit/8447a9e7))
- **ui-svelte:** add Slider ([27a76e61](https://github.com/Udixio/UI/commit/27a76e61))
- **ui-svelte:** add Switch ([320cf8e6](https://github.com/Udixio/UI/commit/320cf8e6))
- **ui-svelte:** add Checkbox ([5fe7e6c5](https://github.com/Udixio/UI/commit/5fe7e6c5))
- **ui-svelte:** add Fab ([22e31fb5](https://github.com/Udixio/UI/commit/22e31fb5))
- **ui-svelte:** IconButton ([b2e4e13e](https://github.com/Udixio/UI/commit/b2e4e13e))
- **ui-svelte:** tooltip attachment and AnchorPositioner ([5759dc30](https://github.com/Udixio/UI/commit/5759dc30))
- **ui-svelte:** Card ([dc68147b](https://github.com/Udixio/UI/commit/dc68147b))
- **ui-svelte:** Badge ([54a6d0ae](https://github.com/Udixio/UI/commit/54a6d0ae))
- **ui-svelte:** Divider ([4ad95813](https://github.com/Udixio/UI/commit/4ad95813))
- **ui-svelte:** ProgressIndicator and Button ([c429a7ea](https://github.com/Udixio/UI/commit/c429a7ea))
- **ui-svelte:** StateLayer and Icon ([5884e9d8](https://github.com/Udixio/UI/commit/5884e9d8))
- **ui-svelte:** controllable state and style runes ([b4264623](https://github.com/Udixio/UI/commit/b4264623))

### 🩹 Fixes

- **badge:** hide first paint with visibility only, not inline opacity ([26a5d036](https://github.com/Udixio/UI/commit/26a5d036))
- **ui-svelte:** forward a presence's options with the keys React forwards ([407d2b2e](https://github.com/Udixio/UI/commit/407d2b2e))
- **ui-react,ui-angular,ui-svelte:** a presence given a motion field is read as a motion ([4e1906d1](https://github.com/Udixio/UI/commit/4e1906d1))
- **motion:** honour what is asked of a name that lands later ([8635fec2](https://github.com/Udixio/UI/commit/8635fec2))
- **ui-svelte:** the review of task 20 is applied ([28be7278](https://github.com/Udixio/UI/commit/28be7278))
- ⚠️  **motion:** contain a failing trigger in the core ([d4028018](https://github.com/Udixio/UI/commit/d4028018))
- **ui-svelte:** type presence as a Svelte transition ([fea8064c](https://github.com/Udixio/UI/commit/fea8064c))
- **ui-svelte:** a stop that throws on a teardown is reported, never thrown ([4a568b3d](https://github.com/Udixio/UI/commit/4a568b3d))
- **ui-svelte:** let a failed run go without throwing, and cover A7 in full ([e456d968](https://github.com/Udixio/UI/commit/e456d968))
- **ui-svelte:** a failed motion binds nothing and never throws ([95ea4b9b](https://github.com/Udixio/UI/commit/95ea4b9b))
- **ui-react,ui-angular,ui-svelte:** create the scroll row only when scrollable ([2c211dd0](https://github.com/Udixio/UI/commit/2c211dd0))
- **core:** close a navigation rail item's gap with its label when the rail collapses ([ad0468fa](https://github.com/Udixio/UI/commit/ad0468fa))
- **core:** let the side sheet and snackbar close labels be set ([d320fce6](https://github.com/Udixio/UI/commit/d320fce6))
- **ui-svelte:** narrow the label elements before untracking their controllers ([6555ba76](https://github.com/Udixio/UI/commit/6555ba76))
- **ui-svelte:** keep the navigation rail item's label controllers across variant changes ([3a8fdb2d](https://github.com/Udixio/UI/commit/3a8fdb2d))
- **ui-svelte:** type the date picker's event parameter ([c9a1b2aa](https://github.com/Udixio/UI/commit/c9a1b2aa))
- **motion:** late records are page content, and a shadow tree is inserted ([ce789afc](https://github.com/Udixio/UI/commit/ce789afc))
- **motion:** an element attached while detached is inserted by script ([3b7d9d2c](https://github.com/Udixio/UI/commit/3b7d9d2c))
- **ui-react,ui-angular,ui-svelte:** a gesture binds the new box when the root of an element with no box is swapped ([c93cd62c](https://github.com/Udixio/UI/commit/c93cd62c))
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
- the workspace defines the motion checks flag where it resolves the motion sources ([2897f609](https://github.com/Udixio/UI/commit/2897f609))
- **ui-svelte:** a staggered exit keeps its element until it has played ([c74a210e](https://github.com/Udixio/UI/commit/c74a210e))
- **ui-react, ui-angular, ui-svelte:** the DatePicker's first render carries no locale- or clock-dependent text ([#418](https://github.com/Udixio/UI/issues/418))
- **motion:** an element the server marked present binds settled in the core, whatever the framework ([a8f01504](https://github.com/Udixio/UI/commit/a8f01504))
- **ui-svelte:** an element already marked present is bound settled, as server-rendered content is ([18591989](https://github.com/Udixio/UI/commit/18591989))
- **ui-svelte:** the motion attachment hands a presence and a replay to a motion not defined yet ([6feaf7a7](https://github.com/Udixio/UI/commit/6feaf7a7))
- **ui-svelte:** give the navigation rail styles their motion prop ([857159e2](https://github.com/Udixio/UI/commit/857159e2))
- **motion:** start a deferred loop paused when it was bound paused ([44e7a742](https://github.com/Udixio/UI/commit/44e7a742))
- **release:** strip development condition from published exports ([ff7ef462](https://github.com/Udixio/UI/commit/ff7ef462))
- **ui:** align native element parity ([67d2d99c](https://github.com/Udixio/UI/commit/67d2d99c))
- **checkbox:** compact layout footprint ([12fc9ef0](https://github.com/Udixio/UI/commit/12fc9ef0))
- **context-menu:** let menu shadow escape popup wrapper ([88095ab7](https://github.com/Udixio/UI/commit/88095ab7))
- **angular:** resolve shared theme build ([4bcdb7b6](https://github.com/Udixio/UI/commit/4bcdb7b6))
- **ci:** preserve Nx release selection for prereleases ([42a2f357](https://github.com/Udixio/UI/commit/42a2f357))
- **ui:** restore toolbar adapter build parity ([eccef39f](https://github.com/Udixio/UI/commit/eccef39f))
- **ui:** align search with material dimensions ([aee66244](https://github.com/Udixio/UI/commit/aee66244))

### 🔥 Performance

- **ui-react,ui-angular,ui-svelte:** values, sequences and gestures bind through the loaded motion module ([c64da5ee](https://github.com/Udixio/UI/commit/c64da5ee))

### ⚠️  Breaking Changes

- **motion:** a loop plays from its motion alone, and its handle pauses it  ([e0630a42](https://github.com/Udixio/UI/commit/e0630a42))
- **motion:** contain a failing trigger in the core  ([d4028018](https://github.com/Udixio/UI/commit/d4028018))
  a failing trigger no longer makes attach, update,
  setPresent, play or detach throw. The failure is reported in development
  and the element keeps its other triggers.
- **ui:** getBinding() and getMotion() without a kind find what play() without a kind plays  ([221770d7](https://github.com/Udixio/UI/commit/221770d7))
  getMotion(el) without a kind no longer prefers the presence, and getMotions(el) is in listed order.
- **ui:** play(kind?) and state play the first listed motion that is not a presence, in every framework  ([36df386f](https://github.com/Udixio/UI/commit/36df386f))
- **motion:** a gesture names its type, not its kind  ([5752069e](https://github.com/Udixio/UI/commit/5752069e))
- **motion:** one timing option and one timing grammar for every API  ([f612275d](https://github.com/Udixio/UI/commit/f612275d))
- **badge:** drive badge visibility with @udixio/motion  ([bfb735e1](https://github.com/Udixio/UI/commit/bfb735e1))
  BadgeProps.transition devient motion ; udxBadgeTransition devient udxBadgeMotion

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

## 0.1.1-next.8 (2026-10-25)

### 🩹 Fixes

- **release:** strip development condition from published exports ([ff7ef462](https://github.com/Udixio/UI/commit/ff7ef462))

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 5.0.1-next.14
- Updated @udixio/theme to 5.0.1-next.12
- Updated @udixio/core to 0.2.2-next.17
- Updated @udixio/icons-rounded-400 to 0.2.2-next.8

### ❤️ Thank You

- Claude Opus 5.5
- Joël VIGREUX

## 0.1.1-next.7 (2026-10-23)

### 🩹 Fixes

- **ui:** align native element parity ([67d2d99c](https://github.com/Udixio/UI/commit/67d2d99c))
- **checkbox:** compact layout footprint ([12fc9ef0](https://github.com/Udixio/UI/commit/12fc9ef0))
- **context-menu:** let menu shadow escape popup wrapper ([88095ab7](https://github.com/Udixio/UI/commit/88095ab7))

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 5.0.1-next.13
- Updated @udixio/core to 0.2.2-next.16

### ❤️ Thank You

- Joël VIGREUX

## 0.1.1-next.5 (2026-10-08)

### 🚀 Features

- **theme:** share ThemeProvider across frameworks ([5a5b3655](https://github.com/Udixio/UI/commit/5a5b3655))

### 🩹 Fixes

- **angular:** resolve shared theme build ([4bcdb7b6](https://github.com/Udixio/UI/commit/4bcdb7b6))

### 🧱 Updated Dependencies

- Updated @udixio/tailwind to 5.0.1-next.11
- Updated @udixio/theme to 5.0.1-next.11
- Updated @udixio/core to 0.2.2-next.15
- Updated @udixio/icons-rounded-400 to 0.2.2-next.6

### ❤️ Thank You

- Joël VIGREUX

## 0.1.1-next.4 (2026-10-08)

### 🚀 Features

- **menu:** add nested action menus and refine context menu ([e509afc1](https://github.com/Udixio/UI/commit/e509afc1))

### 🧱 Updated Dependencies

- Updated @udixio/core to 0.2.2-next.14

### ❤️ Thank You

- Joël VIGREUX

## 0.1.1-next.2 (2026-09-25)

### 🩹 Fixes

- **ci:** preserve Nx release selection for prereleases ([42a2f357](https://github.com/Udixio/UI/commit/42a2f357))

### 🧱 Updated Dependencies

- Updated @udixio/core to 0.2.2-next.12
- Updated @udixio/icons-rounded-400 to 0.2.2-next.5

### ❤️ Thank You

- Joël VIGREUX

## 0.1.1-next.1 (2026-09-23)

### 🚀 Features

- **ui:** add material toolbar ([f9232931](https://github.com/Udixio/UI/commit/f9232931))

### 🩹 Fixes

- **ui:** restore toolbar adapter build parity ([eccef39f](https://github.com/Udixio/UI/commit/eccef39f))
- **ui:** align search with material dimensions ([aee66244](https://github.com/Udixio/UI/commit/aee66244))

### 🧱 Updated Dependencies

- Updated @udixio/core to 0.2.2-next.11

### ❤️ Thank You

- Joël VIGREUX