# Changelog

The stable releases of Udixio UI, summed up for the people who use it. Each package also has its own changelog, with every commit: [ui-react](packages/ui-react/CHANGELOG.md), [ui-angular](packages/ui-angular/CHANGELOG.md), [ui-svelte](packages/ui-svelte/CHANGELOG.md), [theme](packages/theme/CHANGELOG.md), [tailwind](packages/tailwind/CHANGELOG.md), [motion](packages/motion/CHANGELOG.md), [core](packages/core/CHANGELOG.md), [mcp](packages/mcp/CHANGELOG.md).

What a version number promises is written in [Versioning and support](https://ui.udixio.fr/get-started/versioning).

## Unreleased

### Changed

- **ThemeProvider** downloads its worker, about 30 KB compressed, at the first change of theme instead of with the page. The changes made before it is there are computed on the main thread.

### Deprecated

- `createDynamicThemeWorker()` of `@udixio/tailwind`: use `loadDynamicThemeWorker()`, which says when the worker is ready.

## 6.0.0 and 1.0.0 (2026-12-23): the first stable version

`@udixio/ui-react`, `@udixio/theme` and `@udixio/tailwind` 6.0. `@udixio/ui-angular`, `@udixio/ui-svelte`, `@udixio/core`, `@udixio/motion`, `@udixio/mcp` and the `@udixio/icons-*` packages 1.0.

From this version on, a breaking change waits for a major version. To upgrade, follow the [migration guide](https://ui.udixio.fr/get-started/migration).

### New

- **Svelte.** `@udixio/ui-svelte` has the same components as React and Angular.
- **Animation.** `@udixio/motion` plays a named motion when an element appears, enters the view, is hovered or pressed, follows the scroll, or changes place. It works in React, Angular, Svelte and plain HTML, and follows the reduced motion setting. See [Motion](https://ui.udixio.fr/motion).
- **Components.** `Badge`, `Dialog`, `RadioGroup` and `Radio`, `Search`, `Select`, `SplitButton`, `Toolbar` and nested menus.
- **Light and dark areas.** `.light` and `.dark` can be nested at any depth in a page.
- **Theme.** A palette or a colour can be derived from another one. The page itself takes the colours and the type of the theme.
- **Bundlers.** `@udixio/tailwind/vite` is a Vite plugin of its own.
- **Right to left.** The components work in a right-to-left page: their styles use logical classes, and the arrow keys, the slider, the switch, the carousel, the FAB menu and the linear progress follow the reading direction. `SideSheet` takes `position="start"` and `"end"`.
- **Translatable texts.** `LocaleProvider` (React, Svelte) and `provideLocale()` (Angular) set the texts the components write themselves, the locale of the dates and the first day of the week, once for the app. `useLocale()`, `injectLocale()` and `getLocale()` read them. See [Languages and right to left](https://ui.udixio.fr/get-started/languages).
- **Server rendering.** `@udixio/ui-react` can be imported in a React Server Component: its browser modules declare `'use client'`. Next.js, Angular SSR and SvelteKit are tested with real apps.
- **Accessibility.** Every component can be used with the keyboard alone, in the three frameworks. `Chips`, `Toolbar` and `Carousel` move the focus with the arrows, Home and End, the buttons of a rich `Tooltip` can be reached, and a selected, checked or focused state shows in the forced colours of the system. `Chips` with the `input` variant ends with a text field that adds a chip in every framework. The rules are checked with axe in light, dark and forced colours.
- **Angular 22.** `@udixio/ui-angular` works with Angular 21 and 22.

### Changed

- **Fab** follows the sizes of Material 3: `small` is 56 px, `medium` 80 px, `large` 96 px. The default size keeps its 56 px.
- **IconButton** and a compact **Fab** show their label in a tooltip.
- **Button** no longer aligns a `text` button to the edge unless you ask for it with `edgeAligned`.
- **Tabs** scroll when they do not fit, and every panel stays in the page, hidden while it is not selected.
- **Colours.** The default variant computes its neutral colours and its dark accents in a new way, so they move by a few tones.
- **Tooltips** follow the timing, the shape and the colours of Material 3, and they no longer block the pointer once closed.
- **Node.js** 22 or later is needed to build an app or to run `@udixio/mcp`.
- The components of `@udixio/ui-react` have working TypeScript types again: those of 5.0.1 did not resolve.
- `@udixio/ui-react` ships one file per module, imports `@udixio/core` instead of bundling it, and declares `sideEffects`, so a bundler drops the components an app does not use. The exports stay the same.
- **SideSheet** defaults to `position="end"`, the same side as the former `right` in a left-to-right page.
- **Toolbar** is one tab stop: the arrows move among its controls.
- **NavigationRail** renders a `nav` landmark. Name it with `aria-label` when the page has several.
- **Snackbar** has one more element around it, the live region that announces it, and its countdown waits while the pointer or the focus is on it.
- `Tabs`, `Carousel`, `NavigationRail`, `Menu` and a select `TextField` read children written in a Server Component, which they ignored before.

### Fixed

- **Chips** (React): Tab leaves an editable chip, which it could not do before.
- **Chip**: the icon of a selected chip takes the colour of its label, so it stays visible on the container, and a selected `elevated` chip shows that container.
- **Date and select TextField**: the calendar and the options take the focus, close with Escape and return the focus to the field. The button that opens them stays when the field is in error.
- **DatePicker**: the visible month always has a tab stop, and the years can be reached with the keyboard.
- **Carousel**: Enter and Space work on a link or a button inside a slide.
- **Snackbar** is announced by screen readers in every framework.
- **Angular fields**: a `Checkbox`, `Slider`, `Search` or `TextField` without a `name` is no longer sent with its form as "undefined" or "null".
- **MenuSubmenu**: the nested menu is named by the label of its row, and **MenuHeadline** has enough contrast.
- **Theme.** A custom palette no longer makes the engine fail with the `TonalSpot`, `Vibrant`, `Expressive` and `Neutral` variants.
- **Angular Chips** without a `variant` are outlined again, as in React.
- **Svelte DatePicker**: the month button and the years that are not selected take the colours of React and Angular.
- **TypeScript types.** An app compiles without `skipLibCheck`: some types of React, Angular, Svelte and the theme did not resolve, so the editor missed mistakes in the props. They also resolve in an app with `moduleResolution: "nodenext"`, as the `vite.config.ts` of a new Vite app.
- **Next.js.** A build no longer fails with `Can't resolve 'webpack'`.
- **SplitButton** keeps its inner corners between the two buttons when the page changes its reading direction.
- **Angular and Svelte** look the same as React: the size of the buttons in a `Toolbar`, the surface of a `ContextMenu` or a `MenuSubmenu` that holds groups, and the labels given as content to the items of the Svelte `NavigationRail`.
- **Theme configuration.** The type of `fontStyles` accepts a single size of a role, as the generator always did.

### Removed

- The `anim-*` utilities, the `data-anim-*` attributes and `initAnimateOnScroll`, replaced by `@udixio/motion`.
- The `transition` option of the components, replaced by `motion`.
- `SmoothScroll` and `RippleEffect` in React.
- The `className` input in Angular, replaced by the native `class` and by `classes`.
- The object forms `{ hex }`, `{ alias }` and `{ palette }` in the `colors` of a theme.
- The dependency of `@udixio/core` on React, and that of `@udixio/ui-react` on `motion` and `lenis`.

## Versions 1.0 to 5.0

Between August 2025 and August 2026, each package was released on its own and this file was not kept up to date. The breaking changes of each major version are in the package changelogs:

- `@udixio/ui-react`: [1.0](packages/ui-react/CHANGELOG.md#100-2025-08-22), [2.0](packages/ui-react/CHANGELOG.md#200-2025-10-15), [3.0](packages/ui-react/CHANGELOG.md#300-unreleased), [4.0](packages/ui-react/CHANGELOG.md#400-2026-08-10), [5.0](packages/ui-react/CHANGELOG.md#500-2026-08-11)
- `@udixio/theme`: [1.0](packages/theme/CHANGELOG.md#100-2025-08-04), [2.0](packages/theme/CHANGELOG.md#200-2025-10-15), [3.0](packages/theme/CHANGELOG.md#300-2026-08-10), [4.0](packages/theme/CHANGELOG.md#400-2026-08-10), [5.0](packages/theme/CHANGELOG.md#500-2026-08-11)
- `@udixio/tailwind`: [1.0](packages/tailwind/CHANGELOG.md#100-2025-08-04), [2.0](packages/tailwind/CHANGELOG.md#200-2025-10-15), [3.0](packages/tailwind/CHANGELOG.md#300-2026-08-10), [4.0](packages/tailwind/CHANGELOG.md#400-2026-08-10), [5.0](packages/tailwind/CHANGELOG.md#500-2026-08-11)

Before that, all the packages shared one version, listed below.

## [1.9.4](https://github.com/Udixio/UI/compare/v1.9.3...v1.9.4) (2025-07-18)


### Bug Fixes

* **ui:** enhance ToolTip with improved flexibility and integration ([d05a23a](https://github.com/Udixio/UI/commit/d05a23a0891ac73d1e3c0af656eeba61d1e3da62))
* **ui:** improve ToolTip functionality with trigger support and IconButton integration ([fdc3d6c](https://github.com/Udixio/UI/commit/fdc3d6c69b720e6bd1912f4da56f51324baa8a5d))

## [1.9.3](https://github.com/Udixio/UI/compare/v1.9.2...v1.9.3) (2025-07-16)


### Bug Fixes

* **ui:** adjust tooltip styling for shadow and spacing cleanup ([31fadb3](https://github.com/Udixio/UI/commit/31fadb3d87dc84f782bce4f41e352f212f1048f2))
* **ui:** ensure buttons in ToolTip are always an array ([d6be677](https://github.com/Udixio/UI/commit/d6be67771302e69ed58f97ff2e5e6c6afdfb8ba4))

## [1.9.2](https://github.com/Udixio/UI/compare/v1.9.1...v1.9.2) (2025-07-16)


### Bug Fixes

* **ui:** improve ToolTip behavior with hover handling and pointer-events support ([a33ae1d](https://github.com/Udixio/UI/commit/a33ae1de46fd10ec2363997160b5c3fba15b3e91))

## [1.9.1](https://github.com/Udixio/UI/compare/v1.9.0...v1.9.1) (2025-07-16)


### Bug Fixes

* buttons tooltip optional ([c4af5d0](https://github.com/Udixio/UI/commit/c4af5d021c7ebecddaa2e59e757a49f539c166cd))
* **ui:** add `SyncedFixedWrapper` for enhanced ToolTip positioning ([1a7725f](https://github.com/Udixio/UI/commit/1a7725ffe5035ab7f1420cfd02f4de6fc2bf433a))

# [1.9.0](https://github.com/Udixio/UI/compare/v1.8.0...v1.9.0) (2025-07-16)


### Features

* **ui:** add dynamic positioning for ToolTip and enhance story examples ([1c1fdd3](https://github.com/Udixio/UI/commit/1c1fdd334b0531d2d1c1742ea29e0c1a779cdad1))
* **ui:** add ToolTip component for enhanced user interaction ([fbc0184](https://github.com/Udixio/UI/commit/fbc01844ebf184fa4ba169c31df727ae4c48fa2d))
* **ui:** enhance ToolTip with AnimatePresence and improved transitions ([8a062fe](https://github.com/Udixio/UI/commit/8a062fe5c37d2be276caa53c16e833032ec03a88))
* **ui:** enhance ToolTip with variant-based styling and improved behavior ([5cf2359](https://github.com/Udixio/UI/commit/5cf23596d828da76d59c2a5d4546ad1fe005ccc1))
* **ui:** improve ToolTip component with visibility control and enhanced styling ([b263b16](https://github.com/Udixio/UI/commit/b263b16163fb6d8e59c9f7136082a6cdade5bfde))
* **ui:** refine ToolTip dynamic styling and animations ([3e3f6b7](https://github.com/Udixio/UI/commit/3e3f6b7abd907054710edc638bb69ea3f6bc5538))

# [1.8.0](https://github.com/Udixio/UI/compare/v1.7.6...v1.8.0) (2025-07-14)


### Bug Fixes

* button state disabled ([fd1631a](https://github.com/Udixio/UI/commit/fd1631a1a08ec58f4070b3a66a68cb5fc92640b3))


### Features

* **ui:** enhance Button component with new features and improved styling ([2dbfae9](https://github.com/Udixio/UI/commit/2dbfae905cfb3679e3580de6b5cd18273c689ca5))
* **ui:** enhance IconButton component with new features and improved styling ([52bdf04](https://github.com/Udixio/UI/commit/52bdf04b8e49bd3892974a2e6d31eb9381baedb3))

## [1.7.6](https://github.com/Udixio/UI/compare/v1.7.5...v1.7.6) (2025-07-14)


### Bug Fixes

* **ui:** adjust max height of NavigationRail spacer for layout consistency ([cd8119e](https://github.com/Udixio/UI/commit/cd8119e2ddd21ee68e6889fb6291608a1f8a3e0c))

## [1.7.5](https://github.com/Udixio/UI/compare/v1.7.4...v1.7.5) (2025-07-14)


### Bug Fixes

* **ui:** increment item index correctly in NavigationRail ([926fe7d](https://github.com/Udixio/UI/commit/926fe7d140d7def304c7d13139289e9b1af56ebf))

## [1.7.4](https://github.com/Udixio/UI/compare/v1.7.3...v1.7.4) (2025-07-14)


### Bug Fixes

* **ui:** clean up NavigationRail styles and remove unused dependencies ([c807c7a](https://github.com/Udixio/UI/commit/c807c7a2407b4a7ecfe20222c1d971f5dd2aa1e1))

## [1.7.3](https://github.com/Udixio/UI/compare/v1.7.2...v1.7.3) (2025-07-11)


### Bug Fixes

* **ui:** handle React fragments in NavigationRail children ([ba2e2af](https://github.com/Udixio/UI/commit/ba2e2afa68d1ac01e9c4ee08d234f96345fa0fd1))
* **ui:** refine type check for React.Fragment in flattenChildren ([fd1b6bd](https://github.com/Udixio/UI/commit/fd1b6bd08cb895463916c98eafb02d8a60619152))

## [1.7.2](https://github.com/Udixio/UI/compare/v1.7.1...v1.7.2) (2025-07-11)


### Bug Fixes

* **ui:** adjust NavigationRail spacing for alignment ([4a1cd5a](https://github.com/Udixio/UI/commit/4a1cd5ac01063ead74f6f79df0a4f0a802b77a26))

## [1.7.1](https://github.com/Udixio/UI/compare/v1.7.0...v1.7.1) (2025-07-10)


### Bug Fixes

* **ui:** rename NavigationRail props for clarity ([48618ac](https://github.com/Udixio/UI/commit/48618acbf888f31f1daddb442bac6a45b3884a78))

# [1.7.0](https://github.com/Udixio/UI/compare/v1.6.0...v1.7.0) (2025-07-10)


### Bug Fixes

* **ui:** enhance NavigationRail component styling ([a31ecfe](https://github.com/Udixio/UI/commit/a31ecfe9b9143d4450c2f2f58fcc74fa0cac4515))


### Features

* **workflows:** refine release process with distribution tags ([008c9e4](https://github.com/Udixio/UI/commit/008c9e4d5db9bace868322964f1db3ca04d96b7c))

# [1.6.0](https://github.com/Udixio/UI/compare/v1.5.4...v1.6.0) (2025-07-10)


### Bug Fixes

* **styles:** reorder classNames ([b28aec2](https://github.com/Udixio/UI/commit/b28aec2cecc2d9cb7865525acd214fdfadba12f8))


### Features

* add pnpm lockfile for dependency management ([c6013aa](https://github.com/Udixio/UI/commit/c6013aaa825c0e07ec940e9a41f55bc893c632a4))
* **ci:** add semantic-release and new release workflow ([4eca114](https://github.com/Udixio/UI/commit/4eca1149fcf594cc7f855cc785aceda22d7e2afe))
* **ci:** improve release workflow with auto version PRs ([dd723f9](https://github.com/Udixio/UI/commit/dd723f9ab1d2bc852e41f25997da32afa830a5f2))
* **components:** add NavigationRail and NavigationRailItem ([86fea85](https://github.com/Udixio/UI/commit/86fea85a5df30ff08d0e0e1ebd534342dfbd3606))
* **components:** add NavigationRailSection for grouping items ([9edb0a2](https://github.com/Udixio/UI/commit/9edb0a2dcca6de378048ce846c48e770582b5e11))
* **components:** add size variants to IconButton ([7819fa7](https://github.com/Udixio/UI/commit/7819fa70cc56badbc6fda4f7618611b4b500c9b8))
* **components:** add transition support to NavigationRail ([0be885d](https://github.com/Udixio/UI/commit/0be885d5a5bfc2fdad0d44ffc1760322f3a748b5))
* **components:** enhance NavigationRail with extended menu options ([43ec71c](https://github.com/Udixio/UI/commit/43ec71c4bf3388eef61580feefdaee7649b36a7a))
* **components:** implement NavigationRail and related styles ([ea04ce7](https://github.com/Udixio/UI/commit/ea04ce73e24db11784f77662255b66514187d376))
* **config:** add DTS configuration with Rollup external support ([04a0acd](https://github.com/Udixio/UI/commit/04a0acd7ec8fe41edb2eaa3bc9a8a3adf66bbb5f))
* **config:** enhance release configuration for prereleases ([c68ea5c](https://github.com/Udixio/UI/commit/c68ea5c42efa327b91f32e6c654ac98cde815aed))
* **dependencies:** add lodash-es and update imports ([7a51b72](https://github.com/Udixio/UI/commit/7a51b72fffc773d0fd335821a0a9a57bbf59d6af))
* **dependencies:** bump React peerDependencies to v19+ ([56e8bf3](https://github.com/Udixio/UI/commit/56e8bf3ffc6714d31ff084eb7ccf37698df946be))
* **readme:** update documentation for component library ([052e1e2](https://github.com/Udixio/UI/commit/052e1e20c00e1601cf032f27799495034feb1c29))
* **styles:** add `segments` element and improve class handling ([8c69a2b](https://github.com/Udixio/UI/commit/8c69a2bbab10329e04b858b1c9d4b6bb224ac661))

## [1.5.4](https://github.com/Udixio/UI/compare/v1.5.3...v1.5.4) (2025-04-29)


### Bug Fixes

* **theme:** integrate @udixio/theme and migrate configs ([f2220e1](https://github.com/Udixio/UI/commit/f2220e17d866267e629e2a4178244e500cf7525b))

## [1.5.3](https://github.com/Udixio/UI/compare/v1.5.2...v1.5.3) (2025-04-08)


### Bug Fixes

* **icon-button:** simplify onToggle prop definition ([175ec50](https://github.com/Udixio/UI/commit/175ec5073d7dd08819ffa9688680c6d997a94991))

## [1.5.2](https://github.com/Udixio/UI/compare/v1.5.1...v1.5.2) (2025-04-01)


### Bug Fixes

* **custom-scroll:** add throttleDuration prop for flexibility ([08d1405](https://github.com/Udixio/UI/commit/08d1405ad5a42c72807ea668a25ed82a10a417f5))

## [1.5.1](https://github.com/Udixio/UI/compare/v1.5.0...v1.5.1) (2025-04-01)


### Bug Fixes

* enhance logic SmoothScroll component and add storie ([e566ca0](https://github.com/Udixio/UI/commit/e566ca0688b12532f95393fb0440ed88e0bb3fe5))
* improve smooth scroll and custom scroll logic ([10a742e](https://github.com/Udixio/UI/commit/10a742e4a08ffa35836d7cd3ae2ddc4a4fc3afcc))

# [1.5.0](https://github.com/Udixio/UI/compare/v1.4.0...v1.5.0) (2025-02-12)


### Bug Fixes

* **carousel:** correct import path in storybook file ([b2d3057](https://github.com/Udixio/UI/commit/b2d3057731938805eef37dfd6b12be0e3dead951))
* **custom-scroll:** add missing semicolon in interface ([1398f51](https://github.com/Udixio/UI/commit/1398f511ec3d2dcbefab48fdcb319a794cba711b))


### Features

* **carousel:** add draggable support to CustomScroll ([9bb9a7d](https://github.com/Udixio/UI/commit/9bb9a7d87d117343d520229afc831d974fdd37ea))
* **custom-scroll:** add draggable scroll functionality ([5e863d7](https://github.com/Udixio/UI/commit/5e863d77b8341be2c2fd82267f4edf5b6bf38767))
* **custom-scroll:** enhance styling and interaction logic ([096ff7f](https://github.com/Udixio/UI/commit/096ff7fba59f9955bacdbeb2e3b462623c0d7c76))
* **effects:** add custom scroll effect module ([2a19afc](https://github.com/Udixio/UI/commit/2a19afc5bc887ac3b31adc106c7874e66857f0d3))

# [1.4.0](https://github.com/Udixio/UI/compare/v1.3.1...v1.4.0) (2025-02-12)


### Bug Fixes

* add dynamic width handling using ResizeObserver ([6345877](https://github.com/Udixio/UI/commit/63458779b2b00b8838861fe87a021da646b630a5))


### Features

* add dynamic width handling using ResizeObserver ([f2a2c2d](https://github.com/Udixio/UI/commit/f2a2c2d1cf9830253c31b198f4b4663a8d2c8b8e))

## [1.3.1](https://github.com/Udixio/UI/compare/v1.3.0...v1.3.1) (2025-02-10)


### Bug Fixes

* **carousel-item:** update animation easing to linear ([dba807d](https://github.com/Udixio/UI/commit/dba807d6f21b7b32cf880a3344c5e3665e94f781))
* **carousel:** improve layout and scrolling logic ([51d0778](https://github.com/Udixio/UI/commit/51d0778ff0eecc7310db4a7069746bd661b6c816))
* **carousel:** simplify item props and add scroll sensitivity ([833de87](https://github.com/Udixio/UI/commit/833de87d426323ba25407dec20c41c091c19d2e1))

# [1.3.0](https://github.com/Udixio/UI/compare/v1.2.4...v1.3.0) (2025-02-10)


### Bug Fixes

* **smooth-scroll:** correct scroll range calculation ([5271ecc](https://github.com/Udixio/UI/commit/5271ecc95ee35bbc0c763706b580797f4b88b3de))


### Features

* add effects module for scroll-related utilities ([a996831](https://github.com/Udixio/UI/commit/a9968318375c58990b324375a852744fde45c1ba))
* add horizontal scrolling support in SmoothScroll ([c4f34df](https://github.com/Udixio/UI/commit/c4f34df827216066ce428bc4904cf0734641a6ba))
* add smooth scrolling effect with framer-motion ([a26261c](https://github.com/Udixio/UI/commit/a26261c7073fb0f6e1d81c949888faf5500791f9))
* **carousel:** add ease-out transition timing function ([20ad771](https://github.com/Udixio/UI/commit/20ad77199d9912bcd2883bdb358d8b1d43fe2ece))
* **carousel:** add onChange callback for item selection ([c811955](https://github.com/Udixio/UI/commit/c8119558d47256c1a5e87aaaefe0169baede18a2))
* **carousel:** improve scroll and visibility logic ([0a72bd6](https://github.com/Udixio/UI/commit/0a72bd636ba0baa742886750d5a9d1ea892adbab))
* **carousel:** refine width control and improve animations ([13fee41](https://github.com/Udixio/UI/commit/13fee41e9018e92574d0bcd40812debd32f10c76))
* integrate lodash and enhance scroll behavior ([44e4508](https://github.com/Udixio/UI/commit/44e45084b162a790d886adb3549d8f2b9594c3fc))
* **scroll:** add customizable scroll effect component ([75374fd](https://github.com/Udixio/UI/commit/75374fd70b3e971d9ad2173485acbaadd2b84db5))

## [1.2.4](https://github.com/Udixio/UI/compare/v1.2.3...v1.2.4) (2025-02-02)


### Bug Fixes

* make `variant` property optional in interfaces ([7e1e1bb](https://github.com/Udixio/UI/commit/7e1e1bb2247c74162b517e27fa6ba084664f93c3))

## [1.2.3](https://github.com/Udixio/UI/compare/v1.2.2...v1.2.3) (2025-02-02)


### Bug Fixes

* **text-field:** make certain properties optional ([1a8d57c](https://github.com/Udixio/UI/commit/1a8d57cdae9058ead5a13f0fff990a002201b8e2))

## [1.2.2](https://github.com/Udixio/UI/compare/v1.2.1...v1.2.2) (2025-02-02)


### Bug Fixes

* remove path aliases for consistency ([0aca805](https://github.com/Udixio/UI/commit/0aca805efafa821ecd3c38123ca36ad3ea6425f8))
* remove path aliases for consistency ([4595999](https://github.com/Udixio/UI/commit/45959999e5977abb13d8af9a3f43678add8dc954))

## [1.2.1](https://github.com/Udixio/UI/compare/v1.2.0...v1.2.1) (2025-02-02)


### Bug Fixes

* standardize component naming by removing "Component" ([0123c92](https://github.com/Udixio/UI/commit/0123c92cf8f0a8db64575508d61664a1d4424457))

# [1.2.0](https://github.com/Udixio/UI/compare/v1.1.0...v1.2.0) (2025-02-01)


### Bug Fixes

* **carousel:** make visibilityPercentage optional ([6d39063](https://github.com/Udixio/UI/commit/6d39063eef68d61d28898f0f072d6028ecada9dc))
* clean up redundant props in itemStyle function ([51e0389](https://github.com/Udixio/UI/commit/51e0389ca8c5464c07fcac7f0cc7e6da49799972))
* ensure consistent refs and syntax corrections ([d3f4678](https://github.com/Udixio/UI/commit/d3f467891973ac204bc2ee853c680ad05a580039))
* **icon-button:** prevent actions when disabled ([e7d8a3d](https://github.com/Udixio/UI/commit/e7d8a3d1cc717d83eecb6d98ad014fff24442d09))
* **progress-indicator:** correct logical operator grouping ([bd4a111](https://github.com/Udixio/UI/commit/bd4a111d89a6c92e4c8233f807f852e9f2041359))
* **progress-indicator:** update story name for consistency ([a5d7643](https://github.com/Udixio/UI/commit/a5d76436e2b18713edb1f82501a080cbc27f0095))
* **slider:** add type annotation to valueFormatter parameter ([424d67c](https://github.com/Udixio/UI/commit/424d67c945757a519f01c77a57a22df8a41e1a3a))
* **tabs:** adjust tab component behavior and typings ([6a9155d](https://github.com/Udixio/UI/commit/6a9155d5fa2e4a47b01e6102d501e898df573575))
* **tab:** update variable name to isSelected for clarity ([81bd4d2](https://github.com/Udixio/UI/commit/81bd4d27071dc23f0d7eea2a19d17bf37ddc0541))
* trigger release workflow on push to release branches ([b4b1838](https://github.com/Udixio/UI/commit/b4b183888061c35b20163baa4fc4e7c4f744f465))
* **workflow:** conditionally run size-limit-action ([441ccff](https://github.com/Udixio/UI/commit/441ccff108a9ceeb224df3fea2fcd735fe304d67))


### Features

* add path aliases to tsconfig.json ([cf9b28f](https://github.com/Udixio/UI/commit/cf9b28ff09d28c8a377925da306de343c12231a9))
* **button:** replace union type with `MergeExclusive` ([862362c](https://github.com/Udixio/UI/commit/862362c8d55b5820511aef8a84e88fdaec34e0a9))
* remove Avatar component and refactor file structure ([d62bc56](https://github.com/Udixio/UI/commit/d62bc564b6a3ee11ea844baadcffcd3eb7741ca6))
* **slider:** add onChange callback to slider interface ([b001827](https://github.com/Udixio/UI/commit/b001827f5ceefe395ee3d3710ca8ae0855b916a7))
* **slider:** simplify slider stories and enhance styling logic ([e46afe5](https://github.com/Udixio/UI/commit/e46afe533e3bd3edc7fe3d5ad79ff002aeeee019))
* **tsconfig:** add baseUrl configuration ([ab8a740](https://github.com/Udixio/UI/commit/ab8a7400d6fad02d56a615b62b6aeaa344ed84a8))

# [1.1.0](https://github.com/Udixio/UI/compare/v1.0.0...v1.1.0) (2025-01-22)


### Bug Fixes

* specify type for React element cloning ([ed5bac5](https://github.com/Udixio/UI/commit/ed5bac55701183378f347ee007178845f2d138ae))
* **workflow:** trigger release on pull requests only ([ed973cf](https://github.com/Udixio/UI/commit/ed973cfd667764ad290ea1a338b6ac306a849122))


### Features

* add Carousel component and adjust casing ([4153448](https://github.com/Udixio/UI/commit/415344897be17774366b1f09eaf05cb97d169d0c))
* **carousel:** add customizable height and input/output range ([4a43ffc](https://github.com/Udixio/UI/commit/4a43ffc3a0a17cffa50987f32b482313d50babae))
* **carousel:** add dynamic flexBasis calculation for items ([92196bd](https://github.com/Udixio/UI/commit/92196bdc4d2ae002fa77464268da2acd4b8ae17d))
* **carousel:** add dynamic visibility percentage tracking ([f87511f](https://github.com/Udixio/UI/commit/f87511fedef9affcffe72229c79dedeb5101b4ec))
* **carousel:** add margin percentage for better layout control ([89fd461](https://github.com/Udixio/UI/commit/89fd461c36ee496c21e9c5f93f08ebd437f35047))
* **carousel:** add storybook stories and refactor component ([5ab858e](https://github.com/Udixio/UI/commit/5ab858e2b19c5d0b41f2015d7c8fd7d08cbd15cb))
* **carousel:** add support for child items in Carousel ([765bf75](https://github.com/Udixio/UI/commit/765bf75409f65fddfccff1636cab657ab7407156))
* **carousel:** enhance dynamic visibility calculation logic ([c67e9f0](https://github.com/Udixio/UI/commit/c67e9f0728b70549cbe134c02bf97ef74ee17fb3))
* **carousel:** enhance item handling in Carousel ([4c9c2ac](https://github.com/Udixio/UI/commit/4c9c2acae646941c3d16ec22fc09a81995bc52f7))
* **carousel:** enhance visibility logic and animation ([9589039](https://github.com/Udixio/UI/commit/9589039a251960120e36c3826bb7f37cc1db3118))
* **carousel:** implement dynamic item expansion on scroll ([2d0a7df](https://github.com/Udixio/UI/commit/2d0a7df9da6e53a4ab30a4cca7f3f6fcd7ffc188))
* **carousel:** improve item visibility calculations ([8673eb6](https://github.com/Udixio/UI/commit/8673eb64f7075f4e9df8777af932f768d0ce12da))
* **carousel:** improve responsive styling and behavior ([f667d9c](https://github.com/Udixio/UI/commit/f667d9c5dbe3f68d5a94e457a58d8eacfed6593f))
* **carousel:** refactor Carousel component to use factory ([04f3806](https://github.com/Udixio/UI/commit/04f380685d0cafc822e70f842a27e57aed1ddfae))
* dynamically update carousel images with new assets` ([de7c956](https://github.com/Udixio/UI/commit/de7c956e403cee4466ce9a99d8d2e8ebdc119b47))
* enhance component props with Motion support ([ccc70d8](https://github.com/Udixio/UI/commit/ccc70d8e0954d4743b3a34c3c0c62a772dd38c71))
* export carousel component from containment module ([23bc6cf](https://github.com/Udixio/UI/commit/23bc6cf3c90adb7cb83bd89e9cdd5c388da212cf))
* **images:** update example images to new versions ([eb390eb](https://github.com/Udixio/UI/commit/eb390eb3ac80c91c8b65c9fce72610b04a63d70e))
* improve item styling in carousel components ([81ea036](https://github.com/Udixio/UI/commit/81ea036a71fd5cf0968278b43c2b0022a410e60f))

# 1.0.0 (2024-12-30)


### Bug Fixes

* "Include package-lock.json in version control" ([e6d9b39](https://github.com/Udixio/UI/commit/e6d9b39b086111a7caf3c7cfbb0eb1c2757a4113))
* a component must remain in relative position even if it has a className ([4aa212d](https://github.com/Udixio/UI/commit/4aa212d22c1ee6d143c4448d3bd557aee65b0a57))
* **action.yml:** specify shell for .npmrc creation step ([790dd98](https://github.com/Udixio/UI/commit/790dd9841531ed996396d7cae3b94a48705dcd85))
* add 'text-nowrap' class to FabStyle label ([be1de82](https://github.com/Udixio/UI/commit/be1de82fc44e19ea9a390f37fd9da1e74078d91e))
* add button shadow ([a4ef655](https://github.com/Udixio/UI/commit/a4ef65571edf2ab6f0780d42b5f82e08f46be7a6))
* Add FontAwesome authentication for npm ([1f4bac9](https://github.com/Udixio/UI/commit/1f4bac92688abd4466d407d1e4fa733847af8c3f))
* add min width and height to card state ([1885c8c](https://github.com/Udixio/UI/commit/1885c8cc99c3164ca30a88817a75120ece348396))
* Add optional className attributes to button component ([06cd679](https://github.com/Udixio/UI/commit/06cd679d79bb821acab534ebc474630552b9925f))
* Add repository field to package.json ([a8f27dc](https://github.com/Udixio/UI/commit/a8f27dc050c2de19cf6215dd6d0894d344f002ce))
* add switch component base ([062681c](https://github.com/Udixio/UI/commit/062681c093458c39881aaa8535de5eb3a57cb6cc))
* Allow TextField component to be externally controlled ([5b3e1d5](https://github.com/Udixio/UI/commit/5b3e1d5989aa46cd5a50109f5276375d66157320))
* buttons with a link must have styles when disabled ([b5e643b](https://github.com/Udixio/UI/commit/b5e643bf1afbddeddb0b1f04b92e2c1d23884b87))
* card height adjusts according to the child element ([d03af1d](https://github.com/Udixio/UI/commit/d03af1d9200c68da408ed9ab415bd0f62a5dcb2b))
* change button variant condition from 'elevated' to 'filled' ([2c4c922](https://github.com/Udixio/UI/commit/2c4c922467ebb4306030b6ac094454ca37639bfa))
* Correct background color for links used as buttons and update Tailwind Material ([68e5381](https://github.com/Udixio/UI/commit/68e5381b88dd61e39db1969a31d28db9db2fed52))
* Delete src/avatar/index.ts ([44c04fa](https://github.com/Udixio/UI/commit/44c04fadf01570d54d924e568438b41bb7e1f97a))
* enabled textField is optional ([c7dba05](https://github.com/Udixio/UI/commit/c7dba05a61bda761733bffc227c1f0f00d3ef852))
* Enhance Icon component with className modifiers ([5f309ea](https://github.com/Udixio/UI/commit/5f309eaaef65e5d4a07430c946e3138fc76fd031))
* extend CardProps with HTMLAttributes in Card component ([6bbce1c](https://github.com/Udixio/UI/commit/6bbce1cf4f3200b6f0d440317da029d253845d86))
* github action ([89fc740](https://github.com/Udixio/UI/commit/89fc74026206080e200aa7744d6ee05339849e24))
* github Action ([761d5b8](https://github.com/Udixio/UI/commit/761d5b8e704d9ebd6bb6804525b871675342d2f6))
* icon size in TextField component ([07777ae](https://github.com/Udixio/UI/commit/07777ae6505d677e261206de1c1545832a87013d))
* imports must be made automatically ([075d8de](https://github.com/Udixio/UI/commit/075d8deebbbf295a11e5c4f6c8929fe049b8903b))
* Improve cross-platform compatibility in workflow file ([4de90fe](https://github.com/Udixio/UI/commit/4de90fe2d46c8478d77170f60e180e9b9977d2d5))
* increase z-index for leading and trailing icons in TextField ([2079cac](https://github.com/Udixio/UI/commit/2079caceacb5e436188ea8bbc4ee2975f4ab225f))
* infinite loop in Tabs useEffect hook ([e26b575](https://github.com/Udixio/UI/commit/e26b575890465cede5e568519d0c601754dc4e39))
* Move React and ReactDOM from dependencies to peerDependencies ([fb56eb0](https://github.com/Udixio/UI/commit/fb56eb0a5b1beea6ac746b08100a172ce30a9c26))
* Reduce support to Ubuntu for GitHub Actions ([15d2aa2](https://github.com/Udixio/UI/commit/15d2aa2412702cf480dd1725b0d4c3d262c32828))
* Refactor imports/exports and adjust styling configurations ([3f41c6e](https://github.com/Udixio/UI/commit/3f41c6e1dd5abbb3b8d85eaed2c41123f9dc9e4a))
* Refactor package.json dependencies list and adjust peer dependencies ([999da1c](https://github.com/Udixio/UI/commit/999da1c39a5b1e51531b8d245157b9d154894a56))
* refactor TextField component for type compatibility ([1c589d7](https://github.com/Udixio/UI/commit/1c589d7c598be38e953c13a3942df42ad62e11f1))
* remove margin top from slider ([102f5e9](https://github.com/Udixio/UI/commit/102f5e9c5a87976158a717bb107a38220776954d))
* tab index should not be considered as null when it equals 0 ([5cdf26f](https://github.com/Udixio/UI/commit/5cdf26fe15032736aa63bafb906c5889451acad7))
* textField component's styling has been updated to ensure full-width text input and improved autofill behavior. ([2db4873](https://github.com/Udixio/UI/commit/2db4873cbc4f3b04e950ffa402f14d9dc41a3a53))
* TextFields must have a name attribute ([b299805](https://github.com/Udixio/UI/commit/b2998053ab6974ab9503d1e29c1266e985211b4d))
* the supportText must exist, even if it is empty, in case ShowSupportingText is true. ([03685ce](https://github.com/Udixio/UI/commit/03685ced936a286cc260f41084d01b3b964f29f8))
* the tab label should not break into a new line. ([45ea461](https://github.com/Udixio/UI/commit/45ea461ade4c59590d25de49b36b26d121d2951a))
* the tab selected by default was not displayed ([4980fc3](https://github.com/Udixio/UI/commit/4980fc3728880068527cca33fb26b02723f45021))
* the text variant button must not have padding ([3aaf88f](https://github.com/Udixio/UI/commit/3aaf88fb135941fd0b20fd7bebd71ae886ff5486))
* the underline no longer appears ([01fa87e](https://github.com/Udixio/UI/commit/01fa87e27d408c22823bd2ef42c6b5caa3c94cca))
* Update assets path in semantic-release config ([d92f5c6](https://github.com/Udixio/UI/commit/d92f5c676006565966092bcbc65e9687f6f48d54))
* update card CSS class and hover state ([1df2735](https://github.com/Udixio/UI/commit/1df2735638b080b4ce5e4aaa57ba1606c8ca012b))
* update CardStyle for better interactivity ([1d759b9](https://github.com/Udixio/UI/commit/1d759b90cb55c2b82a8b083333c16e9975ad1f93))
* Update child typing and index computation in Tabs component ([33ecd43](https://github.com/Udixio/UI/commit/33ecd4360631802878468ccce1f9b69d7eca8f84))
* Update Chromatic workflow triggers ([b5a18f8](https://github.com/Udixio/UI/commit/b5a18f84fcfee8a7a80ef178a2109908ec5c7acc))
* update divider CSS for vertical orientation ([6720a5d](https://github.com/Udixio/UI/commit/6720a5d1c42fc3c46a1fbd0ceabbeffdd62d4390))
* Update icon import and repository URL ([82b01e5](https://github.com/Udixio/UI/commit/82b01e538a7cb555f2e782466f4f1a465e0c1d8d))
* update Tab component to support both anchor and button elements ([e97b13b](https://github.com/Udixio/UI/commit/e97b13b3938ca5113e2a1bb82992b01c788a886e))
* Update unit test and configuration settings ([21aa7e8](https://github.com/Udixio/UI/commit/21aa7e84ffd6a8ae2cd177affcd5321915eb97e0))
* update z-index and add active indicator in TextField ([3814603](https://github.com/Udixio/UI/commit/38146036a70965777cb9da65844f2af369344901))
* when there is no more error, error icon must disappear ([d6c7658](https://github.com/Udixio/UI/commit/d6c76586ab7944c4e5b8ed8fe9fb4dfb22bbd5c1))


### Features

* add 'name' prop and 'onChange' handler to Slider component ([864eb89](https://github.com/Udixio/UI/commit/864eb8902b481bec420405fcd96e70d69dea7a7c))
* add 'showSupportingText' property to TextField component ([2c960e2](https://github.com/Udixio/UI/commit/2c960e238b3e37ac296b35a1dde5460d878b0163))
* add card component ([b23b668](https://github.com/Udixio/UI/commit/b23b668845f2d8bfc40d1f509f0ffefb52ee327a))
* add className to Tabs ([f7630ee](https://github.com/Udixio/UI/commit/f7630ee3d254dfbec11dff43f574dc243007c997))
* add commit validation script and update release config ([66ebe3d](https://github.com/Udixio/UI/commit/66ebe3d039ffd18e5cf8d259b9ae1d0773fc79bd))
* add examples in TextField.stories.tsx ([fc7b33d](https://github.com/Udixio/UI/commit/fc7b33df3230d7211473516ffd21a7ccc53585af))
* add examples in TextField.stories.tsx ([58b6ab4](https://github.com/Udixio/UI/commit/58b6ab45e0601d7728f951fc04aadc6c4f4ab5b7))
* Add external onChange prop for TextField component ([d97ce54](https://github.com/Udixio/UI/commit/d97ce543bf2214a52b4bcb56c8433a97cec77d89))
* add fab component with storybook stories and styles ([85db360](https://github.com/Udixio/UI/commit/85db360f8f608d422873aec092acbe97d7c83891))
* add FontAwesome token support to workflows ([31ae0ab](https://github.com/Udixio/UI/commit/31ae0ab2820f85102bf6df1fa38c47fa1307cd8c))
* add icon position property to Button component ([f1b5931](https://github.com/Udixio/UI/commit/f1b5931c0b85f198283b56956ba6b014e1277fee))
* add infinity value to slider ([48d7b03](https://github.com/Udixio/UI/commit/48d7b03311de24ffe390a8ee661d443aa5e8e6df))
* add multiline support to TextField component ([0b105d7](https://github.com/Udixio/UI/commit/0b105d7c52f644f8708ee92019d1aec2083b402d))
* add onClick event to IconButton and update TextField styles ([1ebeddc](https://github.com/Udixio/UI/commit/1ebeddc230633dcebd3a27da062787c6ecb797a0))
* add orientation property to Diviser component ([fb73a26](https://github.com/Udixio/UI/commit/fb73a264295eca06b10eeac020afbd0f4ce125ea))
* add ProgressIndicator component and update Card ([15b6992](https://github.com/Udixio/UI/commit/15b6992e01c7d39613df4a170f3cc4670dc9fbd9))
* add ref to Tab event and implement scrolling ([129c762](https://github.com/Udixio/UI/commit/129c762405fcc2435ad30d44fa39cf3a6a18be1e))
* add restricted values to slider component ([c98bdea](https://github.com/Udixio/UI/commit/c98bdeac570e95e32ceb7f4efe8c19869d91d7ba))
* add ripple effect to tabs ([3955854](https://github.com/Udixio/UI/commit/3955854186f56defc3eede4aa99968c8aa266cc5))
* add scrollable feature to navigation tabs ([1a1f06e](https://github.com/Udixio/UI/commit/1a1f06ed457a6d1ccc1735c574bf2130552e9b44))
* add slider component ([02cd7e3](https://github.com/Udixio/UI/commit/02cd7e3313c6f9356898450800e7d9c38bdf41d4))
* add snackBar ([718cb5f](https://github.com/Udixio/UI/commit/718cb5f0ae9d01062befe92f9ed1235a331144e5))
* add spacing in ProgressIndicator ([c8cc58f](https://github.com/Udixio/UI/commit/c8cc58f748ab655815c7b2764686ca0af9984504))
* add stateVariant optional to Tabs ([85a77db](https://github.com/Udixio/UI/commit/85a77db926e97d96109cf40977debb5c3949bd14))
* add suffix to field text ([b272f91](https://github.com/Udixio/UI/commit/b272f91b543032759ebe099965d7daa87d5149af))
* add support for additional props in Tab component ([89978f0](https://github.com/Udixio/UI/commit/89978f01e6d50a262eccf0783fbd87771b595433))
* add tabStyle ([543f2b9](https://github.com/Udixio/UI/commit/543f2b9954aec03abb555caf84ced8cd89bd9e81))
* add TextField component ([f5acd36](https://github.com/Udixio/UI/commit/f5acd3694aaa9ce073838fa3b27dbea69d61f9c6))
* add TextField outlined variant ([2fd928b](https://github.com/Udixio/UI/commit/2fd928b4409706d4336176a7dd4a9c709f775c05))
* add valueFormatter to Slider component ([25cd125](https://github.com/Udixio/UI/commit/25cd12550154b088aac8317b54c07faeb1311722))
* animate slider ([0c9732e](https://github.com/Udixio/UI/commit/0c9732e2e5e562da3656c84a7a8324cbdd230eea))
* **ci:** add NPM_TOKEN to semantic-release environment ([e186809](https://github.com/Udixio/UI/commit/e186809771d1629a45d97f23d1c929b512426255))
* enhance accessibility of Switch component ([1887483](https://github.com/Udixio/UI/commit/18874830d4a039d7276f9d3183213acfb72be4f5))
* enhance accessibility of Switch component ([368f8b8](https://github.com/Udixio/UI/commit/368f8b827e2eccc52786650e9dc2d8615c9469ee))
* enhance ProgressIndicator and integrate loading state in Button ([43b5886](https://github.com/Udixio/UI/commit/43b5886c324cf43634d72df2d24967c996d76cff))
* enhance ProgressIndicator with dynamic behavior ([34b67f3](https://github.com/Udixio/UI/commit/34b67f39f0a19a55e8d30d35dc35999c9a6dfc0b))
* enhance Slider component with step and marks options ([22e7d40](https://github.com/Udixio/UI/commit/22e7d400e434b1fdbb2cf66d6d4ea71ac4c29514))
* export FAB components from library root ([9ab4a06](https://github.com/Udixio/UI/commit/9ab4a06a73d9702494dc99f0b71a7c36d9c8bf12))
* improve accessibility and autoComplete in TextField component ([2d91d17](https://github.com/Udixio/UI/commit/2d91d17c92f42c730671b211bb2e4f9fc9733c59))
* improve interactivity and accessibility of Card and Fab components ([06ce822](https://github.com/Udixio/UI/commit/06ce82273b90c31a183c48b547300a739d3a7a1a))
* refactor and reorganize ProgressIndicator component ([238331f](https://github.com/Udixio/UI/commit/238331ffdcaa4d1eb1875812bf0eb4b358034a99))
* Refactor button component for better type safety and functionality ([a5551f9](https://github.com/Udixio/UI/commit/a5551f9399b1c0d9e830dbc46d74ce0538c68f08))
* refactor Card component structure ([18e5f83](https://github.com/Udixio/UI/commit/18e5f83abeb69b142b07abcfd1b4d257cb82be2d))
* refactor IconButtonVariant from enum to type ([7c6a0f2](https://github.com/Udixio/UI/commit/7c6a0f205f76f0f4dd8109995aeeeb17d7bbd2cd))
* refactor slider logic and add keyboard accessibility ([7e866f8](https://github.com/Udixio/UI/commit/7e866f81569d672889ad5bffb1103c7e6aa089b0))
* refactor tab and tabs components, update file structure ([f9f9625](https://github.com/Udixio/UI/commit/f9f9625ae9c5d256a6ef74d0b0f28e3384047ff3))
* refactor tab selection logic in navigation ([af4397b](https://github.com/Udixio/UI/commit/af4397b21991d211a6c866f41735941ef0ecf88f))
* refactor Tabs in Code Preview ([bae09b3](https://github.com/Udixio/UI/commit/bae09b30a359a22f7110b10f5f6edcf482458080))
* refactor TextField component and its stories ([d4f471b](https://github.com/Udixio/UI/commit/d4f471b97198a91ca5613665d3e13162ebb038dc))
* remove hr to Tabs ([6b96ba1](https://github.com/Udixio/UI/commit/6b96ba1e2cf21c72e121c5a4fb5f11f60c819920))
* remove unused props and simplify Card component ([f973d1e](https://github.com/Udixio/UI/commit/f973d1e543673b295bb063b1c25cc33884ed538b))
* rename StylesHelper and improvement by adding a component customization system ([b868260](https://github.com/Udixio/UI/commit/b868260d2372d799925c958886b4e53b9b54605f))
* setup automated release and adjust package settings for publishing ([72627c1](https://github.com/Udixio/UI/commit/72627c174dd5f527e8d0f744deb2615605eec09b))
* simplify Card component and its usage in Storybook ([f10f16e](https://github.com/Udixio/UI/commit/f10f16e85deb5325d54989dd5b094d92ae15e3d7))
* **slider:** handle Infinity value in mark selection ([42af405](https://github.com/Udixio/UI/commit/42af405ea3fb0f6aa7bb3bae3fe2dcbed533200d))
* tabs can be provided as tabs child ([c8769a6](https://github.com/Udixio/UI/commit/c8769a6b927bd9c676a0bf852e3ffb3dd76df49c))
* update Button component to accept HTML attributes ([b99bd1d](https://github.com/Udixio/UI/commit/b99bd1de790f4313a05dcaa97f8a232073a7f188))
* update ProgressIndicator with auto-hide feature ([6e5d839](https://github.com/Udixio/UI/commit/6e5d839b8dd4dfdf3510e84b312dfb381a9c4601))
* update resize event listener in Tabs ([e4e1e5c](https://github.com/Udixio/UI/commit/e4e1e5c3ca51d9f06e97b3c4540c72f7d23d5255))
* update Snackbar component styling and add onClose function ([e114f32](https://github.com/Udixio/UI/commit/e114f32fcfd1de7134f58d41fb0638a088701d43))
* update Tab component and dependencies ([a9cfaae](https://github.com/Udixio/UI/commit/a9cfaae3f9efd50109832234fd1390a19bb58383))
* Updated MaterialFonts, typography styles, and Tailwind Material version ([968b7f5](https://github.com/Udixio/UI/commit/968b7f5bd341f0cbd7c89be05c58635396af83c4))
* **workflows:** overhaul CI/CD workflows and actions ([0b86120](https://github.com/Udixio/UI/commit/0b86120dcb233e48c1ffd0890432f65e8ba1c3c6))
* wrap Card component with React.forwardRef ([eb256b9](https://github.com/Udixio/UI/commit/eb256b92f7d0615f932176a18f159564e6f06cb0))


### Performance Improvements

* optimize computation of active track position ([fb350f9](https://github.com/Udixio/UI/commit/fb350f9f98bed5c0cd1fb66c3b264f55d9cbd8c4))

# [1.0.0-beta.70](https://github.com/Udixio/UI/compare/v1.0.0-beta.69...v1.0.0-beta.70) (2024-08-16)


### Bug Fixes

* buttons with a link must have styles when disabled ([b5e643b](https://github.com/Udixio/UI/commit/b5e643bf1afbddeddb0b1f04b92e2c1d23884b87))

# [1.0.0-beta.69](https://github.com/Udixio/UI/compare/v1.0.0-beta.68...v1.0.0-beta.69) (2024-08-12)


### Features

* enhance ProgressIndicator and integrate loading state in Button ([43b5886](https://github.com/Udixio/UI/commit/43b5886c324cf43634d72df2d24967c996d76cff))
* enhance ProgressIndicator with dynamic behavior ([34b67f3](https://github.com/Udixio/UI/commit/34b67f39f0a19a55e8d30d35dc35999c9a6dfc0b))
* refactor and reorganize ProgressIndicator component ([238331f](https://github.com/Udixio/UI/commit/238331ffdcaa4d1eb1875812bf0eb4b358034a99))

# [1.0.0-beta.68](https://github.com/Udixio/UI/compare/v1.0.0-beta.67...v1.0.0-beta.68) (2024-08-07)


### Bug Fixes

* refactor TextField component for type compatibility ([1c589d7](https://github.com/Udixio/UI/commit/1c589d7c598be38e953c13a3942df42ad62e11f1))


### Features

* add multiline support to TextField component ([0b105d7](https://github.com/Udixio/UI/commit/0b105d7c52f644f8708ee92019d1aec2083b402d))

# [1.0.0-beta.67](https://github.com/Udixio/UI/compare/v1.0.0-beta.66...v1.0.0-beta.67) (2024-07-18)


### Bug Fixes

* Allow TextField component to be externally controlled ([5b3e1d5](https://github.com/Udixio/UI/commit/5b3e1d5989aa46cd5a50109f5276375d66157320))

# [1.0.0-beta.66](https://github.com/Udixio/UI/compare/v1.0.0-beta.65...v1.0.0-beta.66) (2024-07-18)


### Features

* add onClick event to IconButton and update TextField styles ([1ebeddc](https://github.com/Udixio/UI/commit/1ebeddc230633dcebd3a27da062787c6ecb797a0))
* add suffix to field text ([b272f91](https://github.com/Udixio/UI/commit/b272f91b543032759ebe099965d7daa87d5149af))
* refactor TextField component and its stories ([d4f471b](https://github.com/Udixio/UI/commit/d4f471b97198a91ca5613665d3e13162ebb038dc))

# [1.0.0-beta.65](https://github.com/Udixio/UI/compare/v1.0.0-beta.64...v1.0.0-beta.65) (2024-07-15)


### Bug Fixes

* change button variant condition from 'elevated' to 'filled' ([2c4c922](https://github.com/Udixio/UI/commit/2c4c922467ebb4306030b6ac094454ca37639bfa))

# [1.0.0-beta.64](https://github.com/Udixio/UI/compare/v1.0.0-beta.63...v1.0.0-beta.64) (2024-07-09)


### Bug Fixes

* add 'text-nowrap' class to FabStyle label ([be1de82](https://github.com/Udixio/UI/commit/be1de82fc44e19ea9a390f37fd9da1e74078d91e))

# [1.0.0-beta.63](https://github.com/Udixio/UI/compare/v1.0.0-beta.62...v1.0.0-beta.63) (2024-07-08)


### Features

* add ref to Tab event and implement scrolling ([129c762](https://github.com/Udixio/UI/commit/129c762405fcc2435ad30d44fa39cf3a6a18be1e))

# [1.0.0-beta.62](https://github.com/Udixio/UI/compare/v1.0.0-beta.61...v1.0.0-beta.62) (2024-07-07)


### Bug Fixes

* the tab selected by default was not displayed ([4980fc3](https://github.com/Udixio/UI/commit/4980fc3728880068527cca33fb26b02723f45021))

# [1.0.0-beta.61](https://github.com/Udixio/UI/compare/v1.0.0-beta.60...v1.0.0-beta.61) (2024-07-07)


### Bug Fixes

* tab index should not be considered as null when it equals 0 ([5cdf26f](https://github.com/Udixio/UI/commit/5cdf26fe15032736aa63bafb906c5889451acad7))

# [1.0.0-beta.60](https://github.com/Udixio/UI/compare/v1.0.0-beta.59...v1.0.0-beta.60) (2024-07-07)


### Features

* refactor tab selection logic in navigation ([af4397b](https://github.com/Udixio/UI/commit/af4397b21991d211a6c866f41735941ef0ecf88f))

# [1.0.0-beta.59](https://github.com/Udixio/UI/compare/v1.0.0-beta.58...v1.0.0-beta.59) (2024-07-07)


### Features

* add scrollable feature to navigation tabs ([1a1f06e](https://github.com/Udixio/UI/commit/1a1f06ed457a6d1ccc1735c574bf2130552e9b44))
* update Tab component and dependencies ([a9cfaae](https://github.com/Udixio/UI/commit/a9cfaae3f9efd50109832234fd1390a19bb58383))

# [1.0.0-beta.58](https://github.com/Udixio/UI/compare/v1.0.0-beta.57...v1.0.0-beta.58) (2024-07-05)


### Bug Fixes

* update card CSS class and hover state ([1df2735](https://github.com/Udixio/UI/commit/1df2735638b080b4ce5e4aaa57ba1606c8ca012b))

# [1.0.0-beta.57](https://github.com/Udixio/UI/compare/v1.0.0-beta.56...v1.0.0-beta.57) (2024-07-05)


### Bug Fixes

* update CardStyle for better interactivity ([1d759b9](https://github.com/Udixio/UI/commit/1d759b90cb55c2b82a8b083333c16e9975ad1f93))

# [1.0.0-beta.56](https://github.com/Udixio/UI/compare/v1.0.0-beta.55...v1.0.0-beta.56) (2024-07-05)


### Features

* improve interactivity and accessibility of Card and Fab components ([06ce822](https://github.com/Udixio/UI/commit/06ce82273b90c31a183c48b547300a739d3a7a1a))

# [1.0.0-beta.55](https://github.com/Udixio/UI/compare/v1.0.0-beta.54...v1.0.0-beta.55) (2024-06-28)


### Bug Fixes

* add switch component base ([062681c](https://github.com/Udixio/UI/commit/062681c093458c39881aaa8535de5eb3a57cb6cc))
* the text variant button must not have padding ([3aaf88f](https://github.com/Udixio/UI/commit/3aaf88fb135941fd0b20fd7bebd71ae886ff5486))


### Features

* add icon position property to Button component ([f1b5931](https://github.com/Udixio/UI/commit/f1b5931c0b85f198283b56956ba6b014e1277fee))
* enhance accessibility of Switch component ([1887483](https://github.com/Udixio/UI/commit/18874830d4a039d7276f9d3183213acfb72be4f5))
* enhance accessibility of Switch component ([368f8b8](https://github.com/Udixio/UI/commit/368f8b827e2eccc52786650e9dc2d8615c9469ee))

# [1.0.0-beta.54](https://github.com/Udixio/UI/compare/v1.0.0-beta.53...v1.0.0-beta.54) (2024-06-17)


### Bug Fixes

* remove margin top from slider ([102f5e9](https://github.com/Udixio/UI/commit/102f5e9c5a87976158a717bb107a38220776954d))

# [1.0.0-beta.53](https://github.com/Udixio/UI/compare/v1.0.0-beta.52...v1.0.0-beta.53) (2024-06-17)


### Bug Fixes

* update divider CSS for vertical orientation ([6720a5d](https://github.com/Udixio/UI/commit/6720a5d1c42fc3c46a1fbd0ceabbeffdd62d4390))

# [1.0.0-beta.52](https://github.com/Udixio/UI/compare/v1.0.0-beta.51...v1.0.0-beta.52) (2024-06-17)


### Features

* add orientation property to Diviser component ([fb73a26](https://github.com/Udixio/UI/commit/fb73a264295eca06b10eeac020afbd0f4ce125ea))
* add valueFormatter to Slider component ([25cd125](https://github.com/Udixio/UI/commit/25cd12550154b088aac8317b54c07faeb1311722))

# [1.0.0-beta.51](https://github.com/Udixio/UI/compare/v1.0.0-beta.50...v1.0.0-beta.51) (2024-06-14)


### Features

* update Snackbar component styling and add onClose function ([e114f32](https://github.com/Udixio/UI/commit/e114f32fcfd1de7134f58d41fb0638a088701d43))

# [1.0.0-beta.50](https://github.com/Udixio/UI/compare/v1.0.0-beta.49...v1.0.0-beta.50) (2024-06-14)


### Bug Fixes

* add button shadow ([a4ef655](https://github.com/Udixio/UI/commit/a4ef65571edf2ab6f0780d42b5f82e08f46be7a6))

# [1.0.0-beta.49](https://github.com/Udixio/UI/compare/v1.0.0-beta.48...v1.0.0-beta.49) (2024-06-14)


### Features

* add snackBar ([718cb5f](https://github.com/Udixio/UI/commit/718cb5f0ae9d01062befe92f9ed1235a331144e5))

# [1.0.0-beta.48](https://github.com/Udixio/UI/compare/v1.0.0-beta.47...v1.0.0-beta.48) (2024-06-06)


### Features

* update Button component to accept HTML attributes ([b99bd1d](https://github.com/Udixio/UI/commit/b99bd1de790f4313a05dcaa97f8a232073a7f188))

# [1.0.0-beta.47](https://github.com/Udixio/UI/compare/v1.0.0-beta.46...v1.0.0-beta.47) (2024-06-04)


### Features

* add infinity value to slider ([48d7b03](https://github.com/Udixio/UI/commit/48d7b03311de24ffe390a8ee661d443aa5e8e6df))
* add spacing in ProgressIndicator ([c8cc58f](https://github.com/Udixio/UI/commit/c8cc58f748ab655815c7b2764686ca0af9984504))

# [1.0.0-beta.46](https://github.com/Udixio/UI/compare/v1.0.0-beta.45...v1.0.0-beta.46) (2024-05-30)


### Features

* add 'name' prop and 'onChange' handler to Slider component ([864eb89](https://github.com/Udixio/UI/commit/864eb8902b481bec420405fcd96e70d69dea7a7c))
* add restricted values to slider component ([c98bdea](https://github.com/Udixio/UI/commit/c98bdeac570e95e32ceb7f4efe8c19869d91d7ba))
* add slider component ([02cd7e3](https://github.com/Udixio/UI/commit/02cd7e3313c6f9356898450800e7d9c38bdf41d4))
* animate slider ([0c9732e](https://github.com/Udixio/UI/commit/0c9732e2e5e562da3656c84a7a8324cbdd230eea))
* enhance Slider component with step and marks options ([22e7d40](https://github.com/Udixio/UI/commit/22e7d400e434b1fdbb2cf66d6d4ea71ac4c29514))
* refactor slider logic and add keyboard accessibility ([7e866f8](https://github.com/Udixio/UI/commit/7e866f81569d672889ad5bffb1103c7e6aa089b0))


### Performance Improvements

* optimize computation of active track position ([fb350f9](https://github.com/Udixio/UI/commit/fb350f9f98bed5c0cd1fb66c3b264f55d9cbd8c4))

# [1.0.0-beta.45](https://github.com/Udixio/UI/compare/v1.0.0-beta.44...v1.0.0-beta.45) (2024-05-24)


### Features

* export FAB components from library root ([9ab4a06](https://github.com/Udixio/UI/commit/9ab4a06a73d9702494dc99f0b71a7c36d9c8bf12))

# [1.0.0-beta.44](https://github.com/Udixio/UI/compare/v1.0.0-beta.43...v1.0.0-beta.44) (2024-05-24)


### Features

* add fab component with storybook stories and styles ([85db360](https://github.com/Udixio/UI/commit/85db360f8f608d422873aec092acbe97d7c83891))

# [1.0.0-beta.43](https://github.com/Udixio/UI/compare/v1.0.0-beta.42...v1.0.0-beta.43) (2024-05-20)


### Features

* wrap Card component with React.forwardRef ([eb256b9](https://github.com/Udixio/UI/commit/eb256b92f7d0615f932176a18f159564e6f06cb0))

# [1.0.0-beta.42](https://github.com/Udixio/UI/compare/v1.0.0-beta.41...v1.0.0-beta.42) (2024-05-20)


### Bug Fixes

* extend CardProps with HTMLAttributes in Card component ([6bbce1c](https://github.com/Udixio/UI/commit/6bbce1cf4f3200b6f0d440317da029d253845d86))

# [1.0.0-beta.41](https://github.com/Udixio/UI/compare/v1.0.0-beta.40...v1.0.0-beta.41) (2024-05-07)


### Features

* refactor Card component structure ([18e5f83](https://github.com/Udixio/UI/commit/18e5f83abeb69b142b07abcfd1b4d257cb82be2d))

# [1.0.0-beta.40](https://github.com/Udixio/UI/compare/v1.0.0-beta.39...v1.0.0-beta.40) (2024-05-07)


### Features

* remove unused props and simplify Card component ([f973d1e](https://github.com/Udixio/UI/commit/f973d1e543673b295bb063b1c25cc33884ed538b))

# [1.0.0-beta.39](https://github.com/Udixio/UI/compare/v1.0.0-beta.38...v1.0.0-beta.39) (2024-05-06)


### Bug Fixes

* a component must remain in relative position even if it has a className ([4aa212d](https://github.com/Udixio/UI/commit/4aa212d22c1ee6d143c4448d3bd557aee65b0a57))

# [1.0.0-beta.38](https://github.com/Udixio/UI/compare/v1.0.0-beta.37...v1.0.0-beta.38) (2024-04-27)


### Features

* add ripple effect to tabs ([3955854](https://github.com/Udixio/UI/commit/3955854186f56defc3eede4aa99968c8aa266cc5))
* add stateVariant optional to Tabs ([85a77db](https://github.com/Udixio/UI/commit/85a77db926e97d96109cf40977debb5c3949bd14))

# [1.0.0-beta.37](https://github.com/Udixio/UI/compare/v1.0.0-beta.36...v1.0.0-beta.37) (2024-04-22)


### Features

* add support for additional props in Tab component ([89978f0](https://github.com/Udixio/UI/commit/89978f01e6d50a262eccf0783fbd87771b595433))

# [1.0.0-beta.36](https://github.com/Udixio/UI/compare/v1.0.0-beta.35...v1.0.0-beta.36) (2024-04-22)


### Features

* remove hr to Tabs ([6b96ba1](https://github.com/Udixio/UI/commit/6b96ba1e2cf21c72e121c5a4fb5f11f60c819920))

# [1.0.0-beta.35](https://github.com/Udixio/UI/compare/v1.0.0-beta.34...v1.0.0-beta.35) (2024-04-22)


### Bug Fixes

* the underline no longer appears ([01fa87e](https://github.com/Udixio/UI/commit/01fa87e27d408c22823bd2ef42c6b5caa3c94cca))

# [1.0.0-beta.34](https://github.com/Udixio/UI/compare/v1.0.0-beta.33...v1.0.0-beta.34) (2024-04-22)


### Bug Fixes

* infinite loop in Tabs useEffect hook ([e26b575](https://github.com/Udixio/UI/commit/e26b575890465cede5e568519d0c601754dc4e39))

# [1.0.0-beta.33](https://github.com/Udixio/UI/compare/v1.0.0-beta.32...v1.0.0-beta.33) (2024-04-22)


### Features

* update resize event listener in Tabs ([e4e1e5c](https://github.com/Udixio/UI/commit/e4e1e5c3ca51d9f06e97b3c4540c72f7d23d5255))

# [1.0.0-beta.32](https://github.com/Udixio/UI/compare/v1.0.0-beta.31...v1.0.0-beta.32) (2024-04-22)


### Bug Fixes

* the tab label should not break into a new line. ([45ea461](https://github.com/Udixio/UI/commit/45ea461ade4c59590d25de49b36b26d121d2951a))

# [1.0.0-beta.31](https://github.com/Udixio/UI/compare/v1.0.0-beta.30...v1.0.0-beta.31) (2024-04-22)


### Bug Fixes

* Update child typing and index computation in Tabs component ([33ecd43](https://github.com/Udixio/UI/commit/33ecd4360631802878468ccce1f9b69d7eca8f84))

# [1.0.0-beta.30](https://github.com/Udixio/UI/compare/v1.0.0-beta.29...v1.0.0-beta.30) (2024-04-19)


### Bug Fixes

* add min width and height to card state ([1885c8c](https://github.com/Udixio/UI/commit/1885c8cc99c3164ca30a88817a75120ece348396))

# [1.0.0-beta.29](https://github.com/Udixio/UI/compare/v1.0.0-beta.28...v1.0.0-beta.29) (2024-04-19)


### Features

* add className to Tabs ([f7630ee](https://github.com/Udixio/UI/commit/f7630ee3d254dfbec11dff43f574dc243007c997))

# [1.0.0-beta.28](https://github.com/Udixio/UI/compare/v1.0.0-beta.27...v1.0.0-beta.28) (2024-04-18)


### Bug Fixes

* update Tab component to support both anchor and button elements ([e97b13b](https://github.com/Udixio/UI/commit/e97b13b3938ca5113e2a1bb82992b01c788a886e))


### Features

* add tabStyle ([543f2b9](https://github.com/Udixio/UI/commit/543f2b9954aec03abb555caf84ced8cd89bd9e81))
* refactor tab and tabs components, update file structure ([f9f9625](https://github.com/Udixio/UI/commit/f9f9625ae9c5d256a6ef74d0b0f28e3384047ff3))
* refactor Tabs in Code Preview ([bae09b3](https://github.com/Udixio/UI/commit/bae09b30a359a22f7110b10f5f6edcf482458080))
* rename StylesHelper and improvement by adding a component customization system ([b868260](https://github.com/Udixio/UI/commit/b868260d2372d799925c958886b4e53b9b54605f))
* tabs can be provided as tabs child ([c8769a6](https://github.com/Udixio/UI/commit/c8769a6b927bd9c676a0bf852e3ffb3dd76df49c))

# [1.0.0-beta.27](https://github.com/Udixio/UI/compare/v1.0.0-beta.26...v1.0.0-beta.27) (2024-04-09)


### Features

* refactor IconButtonVariant from enum to type ([7c6a0f2](https://github.com/Udixio/UI/commit/7c6a0f205f76f0f4dd8109995aeeeb17d7bbd2cd))

# [1.0.0-beta.26](https://github.com/Udixio/UI/compare/v1.0.0-beta.25...v1.0.0-beta.26) (2024-04-04)


### Features

* improve accessibility and autoComplete in TextField component ([2d91d17](https://github.com/Udixio/UI/commit/2d91d17c92f42c730671b211bb2e4f9fc9733c59))

# [1.0.0-beta.25](https://github.com/Udixio/UI/compare/v1.0.0-beta.24...v1.0.0-beta.25) (2024-04-04)


### Bug Fixes

* TextFields must have a name attribute ([b299805](https://github.com/Udixio/UI/commit/b2998053ab6974ab9503d1e29c1266e985211b4d))

# [1.0.0-beta.24](https://github.com/Udixio/UI/compare/v1.0.0-beta.23...v1.0.0-beta.24) (2024-04-02)


### Bug Fixes

* the supportText must exist, even if it is empty, in case ShowSupportingText is true. ([03685ce](https://github.com/Udixio/UI/commit/03685ced936a286cc260f41084d01b3b964f29f8))
* when there is no more error, error icon must disappear ([d6c7658](https://github.com/Udixio/UI/commit/d6c76586ab7944c4e5b8ed8fe9fb4dfb22bbd5c1))

# [1.0.0-beta.23](https://github.com/Udixio/UI/compare/v1.0.0-beta.22...v1.0.0-beta.23) (2024-04-02)


### Features

* add 'showSupportingText' property to TextField component ([2c960e2](https://github.com/Udixio/UI/commit/2c960e238b3e37ac296b35a1dde5460d878b0163))

# [1.0.0-beta.22](https://github.com/Udixio/UI/compare/v1.0.0-beta.21...v1.0.0-beta.22) (2024-04-02)


### Bug Fixes

* textField component's styling has been updated to ensure full-width text input and improved autofill behavior. ([2db4873](https://github.com/Udixio/UI/commit/2db4873cbc4f3b04e950ffa402f14d9dc41a3a53))

# [1.0.0-beta.21](https://github.com/Udixio/UI/compare/v1.0.0-beta.20...v1.0.0-beta.21) (2024-04-02)


### Bug Fixes

* increase z-index for leading and trailing icons in TextField ([2079cac](https://github.com/Udixio/UI/commit/2079caceacb5e436188ea8bbc4ee2975f4ab225f))

# [1.0.0-beta.20](https://github.com/Udixio/UI/compare/v1.0.0-beta.19...v1.0.0-beta.20) (2024-04-01)


### Bug Fixes

* update z-index and add active indicator in TextField ([3814603](https://github.com/Udixio/UI/commit/38146036a70965777cb9da65844f2af369344901))

# [1.0.0-beta.19](https://github.com/Udixio/UI/compare/v1.0.0-beta.18...v1.0.0-beta.19) (2024-04-01)


### Bug Fixes

* enabled textField is optional ([c7dba05](https://github.com/Udixio/UI/commit/c7dba05a61bda761733bffc227c1f0f00d3ef852))


### Features

* Add external onChange prop for TextField component ([d97ce54](https://github.com/Udixio/UI/commit/d97ce543bf2214a52b4bcb56c8433a97cec77d89))

# [1.0.0-beta.18](https://github.com/Udixio/UI/compare/v1.0.0-beta.17...v1.0.0-beta.18) (2024-04-01)


### Bug Fixes

* imports must be made automatically ([075d8de](https://github.com/Udixio/UI/commit/075d8deebbbf295a11e5c4f6c8929fe049b8903b))

# [1.0.0-beta.17](https://github.com/Udixio/UI/compare/v1.0.0-beta.16...v1.0.0-beta.17) (2024-03-29)


### Features

* add examples in TextField.stories.tsx ([fc7b33d](https://github.com/Udixio/UI/commit/fc7b33df3230d7211473516ffd21a7ccc53585af))
* add examples in TextField.stories.tsx ([58b6ab4](https://github.com/Udixio/UI/commit/58b6ab45e0601d7728f951fc04aadc6c4f4ab5b7))
* add TextField component ([f5acd36](https://github.com/Udixio/UI/commit/f5acd3694aaa9ce073838fa3b27dbea69d61f9c6))
* add TextField outlined variant ([2fd928b](https://github.com/Udixio/UI/commit/2fd928b4409706d4336176a7dd4a9c709f775c05))

# [1.0.0-beta.16](https://github.com/Udixio/UI/compare/v1.0.0-beta.15...v1.0.0-beta.16) (2024-02-22)


### Features

* update ProgressIndicator with auto-hide feature ([6e5d839](https://github.com/Udixio/UI/commit/6e5d839b8dd4dfdf3510e84b312dfb381a9c4601))

# [1.0.0-beta.15](https://github.com/Udixio/UI/compare/v1.0.0-beta.14...v1.0.0-beta.15) (2024-02-22)


### Features

* add ProgressIndicator component and update Card ([15b6992](https://github.com/Udixio/UI/commit/15b6992e01c7d39613df4a170f3cc4670dc9fbd9))

# [1.0.0-beta.14](https://github.com/Udixio/UI/compare/v1.0.0-beta.13...v1.0.0-beta.14) (2024-02-21)


### Bug Fixes

* card height adjusts according to the child element ([d03af1d](https://github.com/Udixio/UI/commit/d03af1d9200c68da408ed9ab415bd0f62a5dcb2b))

# [1.0.0-beta.13](https://github.com/Udixio/UI/compare/v1.0.0-beta.12...v1.0.0-beta.13) (2024-02-21)


### Features

* simplify Card component and its usage in Storybook ([f10f16e](https://github.com/Udixio/UI/commit/f10f16e85deb5325d54989dd5b094d92ae15e3d7))

# [1.0.0-beta.12](https://github.com/Udixio/UI/compare/v1.0.0-beta.11...v1.0.0-beta.12) (2023-12-08)


### Bug Fixes

* Delete src/avatar/index.ts ([44c04fa](https://github.com/Udixio/UI/commit/44c04fadf01570d54d924e568438b41bb7e1f97a))
* github action ([89fc740](https://github.com/Udixio/UI/commit/89fc74026206080e200aa7744d6ee05339849e24))
* github Action ([761d5b8](https://github.com/Udixio/UI/commit/761d5b8e704d9ebd6bb6804525b871675342d2f6))


### Features

* add card component ([b23b668](https://github.com/Udixio/UI/commit/b23b668845f2d8bfc40d1f509f0ffefb52ee327a))

# [1.0.0-beta.11](https://github.com/Udixio/UI/compare/v1.0.0-beta.10...v1.0.0-beta.11) (2023-11-16)


### Features

* Updated FontTheme, typography styles, and Tailwind Material version ([968b7f5](https://github.com/Udixio/UI/commit/968b7f5bd341f0cbd7c89be05c58635396af83c4))

# [1.0.0-beta.10](https://github.com/Udixio/UI/compare/v1.0.0-beta.9...v1.0.0-beta.10) (2023-10-26)


### Bug Fixes

* Correct background color for links used as buttons and update Tailwind Material ([68e5381](https://github.com/Udixio/UI/commit/68e5381b88dd61e39db1969a31d28db9db2fed52))

# [1.0.0-beta.9](https://github.com/Udixio/UI/compare/v1.0.0-beta.8...v1.0.0-beta.9) (2023-10-18)


### Bug Fixes

* Add optional className attributes to button component ([06cd679](https://github.com/Udixio/UI/commit/06cd679d79bb821acab534ebc474630552b9925f))

# [1.0.0-beta.8](https://github.com/Udixio/UI/compare/v1.0.0-beta.7...v1.0.0-beta.8) (2023-10-11)


### Bug Fixes

* Enhance Icon component with className modifiers ([5f309ea](https://github.com/Udixio/UI/commit/5f309eaaef65e5d4a07430c946e3138fc76fd031))

# [1.0.0-beta.7](https://github.com/Udixio/UI/compare/v1.0.0-beta.6...v1.0.0-beta.7) (2023-10-10)


### Bug Fixes

* Add repository field to package.json ([a8f27dc](https://github.com/Udixio/UI/commit/a8f27dc050c2de19cf6215dd6d0894d344f002ce))


### Features

* Refactor button component for better type safety and functionality ([a5551f9](https://github.com/Udixio/UI/commit/a5551f9399b1c0d9e830dbc46d74ce0538c68f08))

# [1.0.0-beta.6](https://github.com/Udixio/UI/compare/v1.0.0-beta.5...v1.0.0-beta.6) (2023-10-06)


### Bug Fixes

* Move React and ReactDOM from dependencies to peerDependencies ([fb56eb0](https://github.com/Udixio/UI/commit/fb56eb0a5b1beea6ac746b08100a172ce30a9c26))
* Update Chromatic workflow triggers ([b5a18f8](https://github.com/Udixio/UI/commit/b5a18f84fcfee8a7a80ef178a2109908ec5c7acc))

# [1.0.0-beta.5](https://github.com/Udixio/UI/compare/v1.0.0-beta.4...v1.0.0-beta.5) (2023-10-05)


### Bug Fixes

* Update assets path in semantic-release config ([d92f5c6](https://github.com/Udixio/UI/commit/d92f5c676006565966092bcbc65e9687f6f48d54))

# [1.0.0-beta.4](https://github.com/Udixio/UI/compare/v1.0.0-beta.3...v1.0.0-beta.4) (2023-10-05)


### Bug Fixes

* Reduce support to Ubuntu for GitHub Actions ([15d2aa2](https://github.com/Udixio/UI/commit/15d2aa2412702cf480dd1725b0d4c3d262c32828))

# [1.0.0-beta.3](https://github.com/Udixio/UI/compare/v1.0.0-beta.2...v1.0.0-beta.3) (2023-10-05)


### Bug Fixes

* Improve cross-platform compatibility in workflow file ([4de90fe](https://github.com/Udixio/UI/commit/4de90fe2d46c8478d77170f60e180e9b9977d2d5))

# [1.0.0-beta.2](https://github.com/Udixio/UI/compare/v1.0.0-beta.1...v1.0.0-beta.2) (2023-10-05)


### Bug Fixes

* Update unit test and configuration settings ([21aa7e8](https://github.com/Udixio/UI/commit/21aa7e84ffd6a8ae2cd177affcd5321915eb97e0))

# 1.0.0-beta.1 (2023-10-05)


### Bug Fixes

* "Include package-lock.json in version control" ([e6d9b39](https://github.com/Udixio/UI/commit/e6d9b39b086111a7caf3c7cfbb0eb1c2757a4113))
* Add FontAwesome authentication for npm ([1f4bac9](https://github.com/Udixio/UI/commit/1f4bac92688abd4466d407d1e4fa733847af8c3f))
* Refactor imports/exports and adjust styling configurations ([3f41c6e](https://github.com/Udixio/UI/commit/3f41c6e1dd5abbb3b8d85eaed2c41123f9dc9e4a))
* Refactor package.json dependencies list and adjust peer dependencies ([999da1c](https://github.com/Udixio/UI/commit/999da1c39a5b1e51531b8d245157b9d154894a56))
* Update icon import and repository URL ([82b01e5](https://github.com/Udixio/UI/commit/82b01e538a7cb555f2e782466f4f1a465e0c1d8d))


### Features

* setup automated release and adjust package settings for publishing ([72627c1](https://github.com/Udixio/UI/commit/72627c174dd5f527e8d0f744deb2615605eec09b))
