# 6.0.0 (2026-12-15)

### 🚀 Features

- **tailwind:** motion-reduce and motion-safe follow the motion policy ([8a02543e](https://github.com/Udixio/UI/commit/8a02543e))
- **tailwind:** motion-<trigger>-[name] and motion-<trigger>-none ([74ea8945](https://github.com/Udixio/UI/commit/74ea8945))
- **core,tailwind,ui-react,ui-angular,ui-svelte:** scroll affordance for scrollable tabs ([0948b5f4](https://github.com/Udixio/UI/commit/0948b5f4))
- **motion:** Svelte attaches without an entry over page content ([218b4862](https://github.com/Udixio/UI/commit/218b4862))
- **tailwind:** motion-[name] and motion-none set --udx-motion per breakpoint ([65d125f3](https://github.com/Udixio/UI/commit/65d125f3))
- **tailwind:** add configurable default body styles ([f5f9f8ab](https://github.com/Udixio/UI/commit/f5f9f8ab))
- **theme:** share ThemeProvider across frameworks ([5a5b3655](https://github.com/Udixio/UI/commit/5a5b3655))
- **tailwind:** `@udixio/tailwind/vite` — the Vite plugin, with a browser build ([eddcabce](https://github.com/Udixio/UI/commit/eddcabce))
- **tailwind:** add generateStaticThemeCss, shebang on udixio-theme bin ([e2cbfe9f](https://github.com/Udixio/UI/commit/e2cbfe9f))
- ⚠️  **tailwind:** switch light and dark with a toggle, nestable without limit ([721586f4](https://github.com/Udixio/UI/commit/721586f4))

### 🩹 Fixes

- **ci:** run the tests of core, ui-react, theme and tailwind ([b6ffd63f](https://github.com/Udixio/UI/commit/b6ffd63f))
- **core,tailwind:** keep tab overflow, centring and panel motion correct ([5e7ae30a](https://github.com/Udixio/UI/commit/5e7ae30a))
- **theme:** add a mono font family for code ([811f2b98](https://github.com/Udixio/UI/commit/811f2b98))
- **tailwind:** leave the generic font families unquoted ([170103d7](https://github.com/Udixio/UI/commit/170103d7))
- **tailwind:** emit a letter spacing of 0 in the type utilities ([25d245fb](https://github.com/Udixio/UI/commit/25d245fb))
- **core:** keep the navigation rail items at their content width through a collapse ([ab4fd53c](https://github.com/Udixio/UI/commit/ab4fd53c))
- **tailwind:** guard worker scope in Node ([7a8883a5](https://github.com/Udixio/UI/commit/7a8883a5))
- **angular:** resolve shared theme build ([4bcdb7b6](https://github.com/Udixio/UI/commit/4bcdb7b6))
- **theme:** reuse generated CSS before loading theme ([fd4ea61a](https://github.com/Udixio/UI/commit/fd4ea61a))
- **ci:** preserve Nx release selection for prereleases ([42a2f357](https://github.com/Udixio/UI/commit/42a2f357))
- **theme,tailwind:** no identifier mangling in the node build ([ec9582db](https://github.com/Udixio/UI/commit/ec9582db))
- **theme,tailwind:** correct the types pointer, copy LICENSE from the package build ([b44eb4cf](https://github.com/Udixio/UI/commit/b44eb4cf))
- **theme:** synchronize dynamic palette overrides ([3072edb1](https://github.com/Udixio/UI/commit/3072edb1))
- **tailwind:** restore the es2022 and dom.iterable libs ([2b0a6a24](https://github.com/Udixio/UI/commit/2b0a6a24))

### ⚠️  Breaking Changes

- **tailwind:** switch light and dark with a toggle, nestable without limit  ([721586f4](https://github.com/Udixio/UI/commit/721586f4))
  the emitted CSS no longer contains hex values on
  `--color-*`; anything parsing them must read `--udx-light-*` /
  `--udx-dark-*`. The goldens also absorb the pending Tailwind 4.3 drift.

### 🧱 Updated Dependencies

- Updated @udixio/theme to 6.0.0
- Updated @udixio/core to 1.0.0

### ❤️ Thank You

- Claude
- Claude Haiku 5.5
- Claude Opus 5
- Claude Opus 5.5
- Joël VIGREUX

## 5.0.1-next.14 (2026-10-25)

### 🧱 Updated Dependencies

- Updated @udixio/theme to 5.0.1-next.12

## 5.0.1-next.13 (2026-10-23)

### 🩹 Fixes

- **tailwind:** guard worker scope in Node ([7a8883a5](https://github.com/Udixio/UI/commit/7a8883a5))

### ❤️ Thank You

- Joël VIGREUX

## 5.0.1-next.11 (2026-10-08)

### 🚀 Features

- **theme:** share ThemeProvider across frameworks ([5a5b3655](https://github.com/Udixio/UI/commit/5a5b3655))

### 🩹 Fixes

- **angular:** resolve shared theme build ([4bcdb7b6](https://github.com/Udixio/UI/commit/4bcdb7b6))

### 🧱 Updated Dependencies

- Updated @udixio/theme to 5.0.1-next.11

### ❤️ Thank You

- Joël VIGREUX

## 5.0.1-next.10 (2026-09-25)

### 🩹 Fixes

- **theme:** reuse generated CSS before loading theme ([fd4ea61a](https://github.com/Udixio/UI/commit/fd4ea61a))

### 🧱 Updated Dependencies

- Updated @udixio/theme to 5.0.1-next.10

### ❤️ Thank You

- Joël VIGREUX

## 5.0.1-next.9 (2026-09-25)

### 🩹 Fixes

- **ci:** preserve Nx release selection for prereleases ([42a2f357](https://github.com/Udixio/UI/commit/42a2f357))

### 🧱 Updated Dependencies

- Updated @udixio/theme to 5.0.1-next.9

### ❤️ Thank You

- Joël VIGREUX

## 5.0.1-next.6 (2026-09-18)

### 🩹 Fixes

- **theme,tailwind:** correct the types pointer, copy LICENSE from the package build ([b44eb4cf](https://github.com/Udixio/UI/commit/b44eb4cf))

### 🧱 Updated Dependencies

- Updated @udixio/theme to 5.0.1-next.6

### ❤️ Thank You

- Claude Opus 5
- Joël VIGREUX

## 5.0.1-next.5 (2026-09-18)

### 🚀 Features

- **tailwind:** `@udixio/tailwind/vite` — the Vite plugin, with a browser build ([eddcabce](https://github.com/Udixio/UI/commit/eddcabce))

### 🧱 Updated Dependencies

- Updated @udixio/theme to 5.0.1-next.5

### ❤️ Thank You

- Claude Opus 5
- Joël VIGREUX

## 5.0.1-next.4 (2026-09-17)

### 🚀 Features

- **tailwind:** add generateStaticThemeCss, shebang on udixio-theme bin ([e2cbfe9f](https://github.com/Udixio/UI/commit/e2cbfe9f))

### 🧱 Updated Dependencies

- Updated @udixio/theme to 5.0.1-next.4

### ❤️ Thank You

- Claude Opus 5
- Joël VIGREUX

## 5.0.1-next.2 (2026-08-24)

### 🩹 Fixes

- **theme:** synchronize dynamic palette overrides ([3072edb1](https://github.com/Udixio/UI/commit/3072edb1))

### 🧱 Updated Dependencies

- Updated @udixio/theme to 5.0.1-next.2

### ❤️ Thank You

- Joël VIGREUX

## 5.0.1-next.0 (2026-08-16)

### 🧱 Updated Dependencies

- Updated @udixio/theme to 5.0.1-next.0

# 5.0.0 (2026-08-11)

### 🚀 Features

- **tailwind:** make the Tailwind palette reset opt-out ([dddd7229](https://github.com/Udixio/UI/commit/dddd7229))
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

- Updated @udixio/theme to 5.0.0

### ❤️ Thank You

- Claude Opus 5
- Joël VIGREUX

# 4.0.0 (2026-08-10)

### 🧱 Updated Dependencies

- Updated @udixio/theme to 4.0.0

# 3.0.0 (2026-08-10)

### 🚀 Features

- ⚠️  **tailwind:** migrate consumers to explicit udixio.generated.css import ([ba252ad5](https://github.com/Udixio/UI/commit/ba252ad5))
- **tailwind:** state utilities as pure CSS helper ([ea5a70ec](https://github.com/Udixio/UI/commit/ea5a70ec))
- **tailwind:** typography utilities as pure CSS helper ([9a22ed04](https://github.com/Udixio/UI/commit/9a22ed04))
- **tailwind:** shadow utilities as pure CSS helper ([1959648f](https://github.com/Udixio/UI/commit/1959648f))

### 🩹 Fixes

- **tailwind:** restore named state-group utilities as a plugin ([ebd4e078](https://github.com/Udixio/UI/commit/ebd4e078))

### ⚠️  Breaking Changes

- **tailwind:** migrate consumers to explicit udixio.generated.css import  ([ba252ad5](https://github.com/Udixio/UI/commit/ba252ad5))
  @udixio/tailwind no longer scans the filesystem or injects an
  @import into the user's CSS. Consumers must import the generated file explicitly
  (@import "./udixio.generated.css") and set TailwindPlugin({ outFile }). The
  generated file is gitignored and rebuilt each run.

### 🧱 Updated Dependencies

- Updated @udixio/theme to 3.0.0

### ❤️ Thank You

- Claude Opus 4.8
- Joël VIGREUX

## 2.5.0 (2026-04-11)

### 🚀 Features

- add global logging prefix and optimize error handling ([62c499e](https://github.com/Udixio/UI/commit/62c499e))

### 🩹 Fixes

- ensure deduplication of concurrent file writes in Node.js ([095e4b6](https://github.com/Udixio/UI/commit/095e4b6))

### 🧱 Updated Dependencies

- Updated @udixio/theme to 2.1.22

### ❤️ Thank You

- Joël VIGREUX

## 2.4.21 (2026-04-11)

### 🚀 Features

- **tailwind:** add SSR-compatible CSS output for plugins ([b79430c](https://github.com/Udixio/UI/commit/b79430c))

### 🧱 Updated Dependencies

- Updated @udixio/theme to 2.1.21

### ❤️ Thank You

- Joël VIGREUX

## 2.4.20 (2026-04-10)

### 🧱 Updated Dependencies

- Updated @udixio/theme to 2.1.20

## 2.4.19 (2026-04-09)

### 🧱 Updated Dependencies

- Updated @udixio/theme to 2.1.19

## 2.4.18 (2026-03-22)

### 🚀 Features

- **theme:** enhance `sourceColor` flexibility and improve context handling ([9bb6068](https://github.com/Udixio/UI/commit/9bb6068))

### 🧱 Updated Dependencies

- Updated @udixio/theme to 2.1.18

### ❤️ Thank You

- Joël VIGREUX

## 2.4.17 (2026-03-20)

### 🧱 Updated Dependencies

- Updated @udixio/theme to 2.1.17

## 2.4.16 (2026-02-15)

### 🧱 Updated Dependencies

- Updated @udixio/theme to 2.1.16

## 2.4.15 (2026-02-15)

### 🧱 Updated Dependencies

- Updated @udixio/theme to 2.1.15

## 2.4.14 (2026-02-08)

### 🧱 Updated Dependencies

- Updated @udixio/theme to 2.1.14

## 2.4.13 (2026-02-02)

### 🧱 Updated Dependencies

- Updated @udixio/theme to 2.1.13

## 2.4.12 (2026-01-30)

### 🧱 Updated Dependencies

- Updated @udixio/theme to 2.1.12

## 2.4.11 (2026-01-26)

### 🩹 Fixes

- **tailwind:** improve `fontFamily` support with improved processing for CSS compatibility ([5538980](https://github.com/Udixio/UI/commit/5538980))

### ❤️ Thank You

- Joël VIGREUX

## 2.4.10 (2026-01-26)

### 🩹 Fixes

- **tailwind:** handle array font-family values in `baseTextStyle` ([2014572](https://github.com/Udixio/UI/commit/2014572))

### ❤️ Thank You

- Joël VIGREUX

## 2.4.9 (2026-01-18)

### 🩹 Fixes

- **ui-react:** refine card styles, enhance theme color support, and update dependencies ([b89ca17](https://github.com/Udixio/UI/commit/b89ca17))

### 🧱 Updated Dependencies

- Updated @udixio/theme to 2.1.11

### ❤️ Thank You

- Joël VIGREUX

## 2.4.8 (2026-01-18)

### 🧱 Updated Dependencies

- Updated @udixio/theme to 2.1.10

## 2.4.7 (2026-01-09)

### 🧱 Updated Dependencies

- Updated @udixio/theme to 2.1.9

## 2.4.6 (2026-01-07)

### 🧱 Updated Dependencies

- Updated @udixio/theme to 2.1.8

## 2.4.5 (2026-01-07)

### 🧱 Updated Dependencies

- Updated @udixio/theme to 2.1.7

## 2.4.4 (2025-12-16)

### 🧱 Updated Dependencies

- Updated @udixio/theme to 2.1.6

## 2.4.3 (2025-12-16)

### 🧱 Updated Dependencies

- Updated @udixio/theme to 2.1.5

## 2.4.2 (2025-12-16)

### 🧱 Updated Dependencies

- Updated @udixio/theme to 2.1.4

## 2.4.1 (2025-11-05)

### 🧱 Updated Dependencies

- Updated @udixio/theme to 2.1.3

## 2.4.0 (2025-11-03)

### 🚀 Features

- **ui-react, plugins-tailwind:** migrate to `State` component for unified state handling ([92996bc](https://github.com/Udixio/UI/commit/92996bc))
- **ui-react, plugins-tailwind:** enhance `State` component and streamline state utilities ([0e1858a](https://github.com/Udixio/UI/commit/0e1858a))

### ❤️ Thank You

- Joël VIGREUX

## 2.3.7 (2025-10-17)

### 🩹 Fixes

- **theme, plugins-tailwind:** improve container caching and enhance debugging logs ([a8f955d](https://github.com/Udixio/UI/commit/a8f955d))

### 🧱 Updated Dependencies

- Updated @udixio/theme to 2.1.2

### ❤️ Thank You

- Joël VIGREUX

## 2.3.6 (2025-10-17)

### 🩹 Fixes

- **theme, plugins-tailwind:** enhance instance management and fix subThemes processing ([0a1b42e](https://github.com/Udixio/UI/commit/0a1b42e))

### 🧱 Updated Dependencies

- Updated @udixio/theme to 2.1.1

### ❤️ Thank You

- Joël VIGREUX

## 2.3.5 (2025-10-17)

### 🩹 Fixes

- **plugins-tailwind:** correct `dx` and `dy` value mappings in animation plugin ([7bb82d9](https://github.com/Udixio/UI/commit/7bb82d9))

### ❤️ Thank You

- Joël VIGREUX

## 2.3.4 (2025-10-17)

### 🧱 Updated Dependencies

- Updated @udixio/theme to 2.1.0

## 2.3.3 (2025-10-16)

### 🩹 Fixes

- **animation:** unify variable structure for scroll animations ([3f73978](https://github.com/Udixio/UI/commit/3f73978))

### ❤️ Thank You

- Joël VIGREUX

## 2.3.2 (2025-10-16)

### 🩹 Fixes

- **animation:** update variable names for consistency with CSS conventions ([b13c01c](https://github.com/Udixio/UI/commit/b13c01c))

### ❤️ Thank You

- Joël VIGREUX

## 2.3.1 (2025-10-16)

### 🩹 Fixes

- **animation:** streamline variable names for consistency ([4b390dd](https://github.com/Udixio/UI/commit/4b390dd))

### ❤️ Thank You

- Joël VIGREUX

## 2.3.0 (2025-10-16)

### 🚀 Features

- **animation:** add `run` and `paused` states for `out` animations ([dc134d3](https://github.com/Udixio/UI/commit/dc134d3))

### ❤️ Thank You

- Joël VIGREUX

## 2.2.0 (2025-10-16)

### 🚀 Features

- **animation:** refactor `createAnimation` to support enhanced parameterization and new utilities ([96d1423](https://github.com/Udixio/UI/commit/96d1423))
- **animation:** add `supportsNegativeValues` and enhance `slide` utility generation ([e9558db](https://github.com/Udixio/UI/commit/e9558db))

### ❤️ Thank You

- Joël VIGREUX

## 2.1.0 (2025-10-16)

### 🚀 Features

- **animation:** remove redundant `updateAnimNamesAndWillChange` logic and centralize handling in `animation` plugin ([d13c4d7](https://github.com/Udixio/UI/commit/d13c4d7))

### ❤️ Thank You

- Joël VIGREUX

# 2.0.0 (2025-10-15)

### 🚀 Features

- **animation:** rename `zoom` to `scale` and add scroll-driven utilities ([cbc8141](https://github.com/Udixio/UI/commit/cbc8141))
- **animation:** rename classes and refine scroll-driven animations ([414a875](https://github.com/Udixio/UI/commit/414a875))
- **animation:** enhance dependency handling and refine utility updates ([aa91136](https://github.com/Udixio/UI/commit/aa91136))
- **animation:** update `createAnimation` to support multi-step definitions and enhance utility generation ([a293d94](https://github.com/Udixio/UI/commit/a293d94))
- **animation:** enhance state handling and optimize utility usage ([1f134b4](https://github.com/Udixio/UI/commit/1f134b4))
- **animation:** refactor animation utilities and improve `createAnimation` logic ([dc55651](https://github.com/Udixio/UI/commit/dc55651))
- **animation:** refactor animation utilities and integrate `text-case` ([cc44456](https://github.com/Udixio/UI/commit/cc44456))
- **animation:** reintroduce `out` animations and add utility aliases ([b278026](https://github.com/Udixio/UI/commit/b278026))
- **ui:** refactor animation utilities and remove redundant exit animations ([d7719cb](https://github.com/Udixio/UI/commit/d7719cb))
- **ui:** update animation utilities and documentation for consistency ([1001b70](https://github.com/Udixio/UI/commit/1001b70))
- **ui:** simplify animation plugin and enhance utility structure ([8b43734](https://github.com/Udixio/UI/commit/8b43734))
- **ui:** add prefix option to animation plugin for customizable utility namespaces ([e94ef87](https://github.com/Udixio/UI/commit/e94ef87))
- **ui:** refine animations and Tailwind plugin for better customization ([62ad9bf](https://github.com/Udixio/UI/commit/62ad9bf))
- **ui:** remove legacy JS-based scroll animations and refine scroll-driven components ([d098430](https://github.com/Udixio/UI/commit/d098430))
- **ui:** overhaul animation plugin for customizability and flexibility ([8993d62](https://github.com/Udixio/UI/commit/8993d62))
- **ui:** enhance scroll animations with fallback and Tailwind integration ([b5bec58](https://github.com/Udixio/UI/commit/b5bec58))
- **theme:** streamline color management and refactor configuration ([b1b1211](https://github.com/Udixio/UI/commit/b1b1211))
- **doc:** add color token and gallery components ([a3356c0](https://github.com/Udixio/UI/commit/a3356c0))

### 🩹 Fixes

- the external colors must be coherent ([08cd685](https://github.com/Udixio/UI/commit/08cd685))

### 🧱 Updated Dependencies

- Updated @udixio/theme to 2.0.0

### ❤️ Thank You

- Joël VIGREUX

## 1.7.2 (2025-09-04)

### 🧱 Updated Dependencies

- Updated @udixio/theme to 1.3.0

## 1.7.1 (2025-08-31)

### 🩹 Fixes

- **tailwind:** make `normalizePath` asynchronous in file handling methods ([510dd53](https://github.com/Udixio/UI/commit/510dd53))

### ❤️ Thank You

- Joël VIGREUX

## 1.7.0 (2025-08-31)

### 🚀 Features

- **tailwind:** enhance dynamic theming with flexible CSS selectors ([64bef44](https://github.com/Udixio/UI/commit/64bef44))

### 🩹 Fixes

- **tailwind:** correct indentation in dynamic CSS generation and adjust imports ([701599f](https://github.com/Udixio/UI/commit/701599f))

### ❤️ Thank You

- Joël VIGREUX

## 1.6.0 (2025-08-29)

### 🚀 Features

- **tailwind:** add dynamic variant support and improve dark mode handling ([f5ea520](https://github.com/Udixio/UI/commit/f5ea520))

### 🩹 Fixes

- **tailwind:** correct export paths in package.json for node builds ([1e5e6d3](https://github.com/Udixio/UI/commit/1e5e6d3))
- **tailwind:** refine color handling and improve theme initialization ([dbb2254](https://github.com/Udixio/UI/commit/dbb2254))

### ❤️ Thank You

- Joël VIGREUX

## 1.5.0 (2025-08-28)

### 🚀 Features

- **tailwind:** enhance browser integration with direct CSS compilation ([ac2caad](https://github.com/Udixio/UI/commit/ac2caad))
- **tailwind:** refactor browser integration and update dependencies ([3698754](https://github.com/Udixio/UI/commit/3698754))
- **tailwind:** implement browser-specific runtime for dynamic stylesheet handling ([da29439](https://github.com/Udixio/UI/commit/da29439))

### ❤️ Thank You

- Joël VIGREUX

## 1.4.0 (2025-08-27)

### 🚀 Features

- **theme, tailwind, ui-react:** update package entries and async plugin resolution ([be9c65c](https://github.com/Udixio/UI/commit/be9c65c))
- **tailwind:** split browser and node-specific logic with updated exports ([5335caa](https://github.com/Udixio/UI/commit/5335caa))
- **theme, ui-react, tailwind:** introduce node polyfills and improve async support ([f5c816a](https://github.com/Udixio/UI/commit/f5c816a))
- **tailwind:** add `@tailwindcss/browser` support and improve environment handling ([166d850](https://github.com/Udixio/UI/commit/166d850))
- integrate `rollup-plugin-visualizer` into Vite configs ([c92311a](https://github.com/Udixio/UI/commit/c92311a))
- **tailwind:** improve file utilities with enhanced CLI logging using `chalk` ([a32de93](https://github.com/Udixio/UI/commit/a32de93))

### 🧱 Updated Dependencies

- Updated @udixio/theme to 1.2.0

### ❤️ Thank You

- Joël VIGREUX

## 1.3.0 (2025-08-25)

### 🚀 Features

- **tailwind:** enhance file utilities and integrate `pathe` for path normalization ([2c73d40](https://github.com/Udixio/UI/commit/2c73d40))

### 🧱 Updated Dependencies

- Updated @udixio/theme to 1.1.0

### ❤️ Thank You

- Joël VIGREUX

## 1.2.1 (2025-08-22)

### 🩹 Fixes

- **tailwind:** remove unused imports and enhance breakpoint parsing ([34dc995](https://github.com/Udixio/UI/commit/34dc995))

### ❤️ Thank You

- Joël VIGREUX

## 1.2.0 (2025-08-21)

### 🚀 Features

- **tailwind:** add custom shadow utility plugin ([8e3485e](https://github.com/Udixio/UI/commit/8e3485e))

### ❤️ Thank You

- Joël VIGREUX

## 1.1.0 (2025-08-21)

### 🚀 Features

- **doc:** integrate Udixio ecosystem into Astro project ([ca6b750](https://github.com/Udixio/UI/commit/ca6b750))

### ❤️ Thank You

- Joël VIGREUX

# 1.0.0 (2025-08-04)

### 🚀 Features

- **tailwind:** readapts tailwind plugin ([5639159](https://github.com/Udixio/UI/commit/5639159))
- **theme:** add vite adapter ([0857e3e](https://github.com/Udixio/UI/commit/0857e3e))
- ⚠️  **theme:** replace `ConfigService` with abstract adapter-based architecture ([bf01991](https://github.com/Udixio/UI/commit/bf01991))
- **theme:** introduce `VitePlugin` and enhance plugin system ([8989e95](https://github.com/Udixio/UI/commit/8989e95))
- **theme:** migrate build system from Rollup to Vite for improved performance and configuration ([3f33657](https://github.com/Udixio/UI/commit/3f33657))
- **tailwind:** migrate build system to Vite for improved developer experience ([ae0fe46](https://github.com/Udixio/UI/commit/ae0fe46))
- **package:** add `publishConfig` to package.json for public npm publishing ([40307c0](https://github.com/Udixio/UI/commit/40307c0))
- **package:** add `repository` field to package.json files ([a05ca80](https://github.com/Udixio/UI/commit/a05ca80))
- **tailwind:** restructure packages and update dependencies ([0f62e58](https://github.com/Udixio/UI/commit/0f62e58))
- **tailwind:** refactor package structure and dependencies ([81b4640](https://github.com/Udixio/UI/commit/81b4640))
- **tailwind:** refactor plugin and integrate theme dependencies ([34501e3](https://github.com/Udixio/UI/commit/34501e3))
- **tailwind:** remove Tailwind library and update dependencies ([bd84038](https://github.com/Udixio/UI/commit/bd84038))
- **tailwind:** add initial Tailwind library setup ([8fd43f0](https://github.com/Udixio/UI/commit/8fd43f0))

### 🩹 Fixes

- error lint ([33670ea](https://github.com/Udixio/UI/commit/33670ea))
- **dependencies:** update `pnpm-lock.yaml` for lockfile version and dependency adjustments ([22bb1a8](https://github.com/Udixio/UI/commit/22bb1a8))
- add `types` field to package exports and correct file extensions ([6b8ce9c](https://github.com/Udixio/UI/commit/6b8ce9c))
- **theme:** make config loading asynchronous to improve initialization flow ([d5de04f](https://github.com/Udixio/UI/commit/d5de04f))
- **dependencies:** update `pnpm-lock.yaml` for consistency and compatibility ([e6dfc9d](https://github.com/Udixio/UI/commit/e6dfc9d))
- **tailwind:** enable SSR in Vite build configuration ([d85e3a9](https://github.com/Udixio/UI/commit/d85e3a9))
- **theme:** switch to ES module exports and adjust package type ([7314ded](https://github.com/Udixio/UI/commit/7314ded))
- **tailwind:** update `main` field in package.json and clean up index export ([14f3b7a](https://github.com/Udixio/UI/commit/14f3b7a))

### ⚠️  Breaking Changes

- ⚠️  **theme:** replace `ConfigService` with abstract adapter-based architecture ([bf01991](https://github.com/Udixio/UI/commit/bf01991))

### 🧱 Updated Dependencies

- Updated @udixio/theme to 1.0.0

### ❤️ Thank You

- Joël VIGREUX

## 0.5.3 (2025-07-25)

### 🩹 Fixes

- add `types` field to package exports and correct file extensions ([6b8ce9c](https://github.com/Udixio/UI/commit/6b8ce9c))

### 🧱 Updated Dependencies

- Updated theme to 0.5.3

### ❤️ Thank You

- Joël VIGREUX

## 0.5.2 (2025-07-25)

### 🧱 Updated Dependencies

- Updated theme to 0.5.2

## 0.5.1 (2025-07-25)

### 🩹 Fixes

- **theme:** make config loading asynchronous to improve initialization flow ([d5de04f](https://github.com/Udixio/UI/commit/d5de04f))

### 🧱 Updated Dependencies

- Updated theme to 0.5.1

### ❤️ Thank You

- Joël VIGREUX

## 0.5.0 (2025-07-25)

### 🚀 Features

- **theme:** migrate build system from Rollup to Vite for improved performance and configuration ([3f33657](https://github.com/Udixio/UI/commit/3f33657))

### 🧱 Updated Dependencies

- Updated theme to 0.5.0

### ❤️ Thank You

- Joël VIGREUX

## 0.4.1 (2025-07-25)

### 🩹 Fixes

- **dependencies:** update `pnpm-lock.yaml` for consistency and compatibility ([e6dfc9d](https://github.com/Udixio/UI/commit/e6dfc9d))

### 🧱 Updated Dependencies

- Updated theme to 0.4.2

### ❤️ Thank You

- Joël VIGREUX

## 0.4.0 (2025-07-25)

### 🚀 Features

- **tailwind:** migrate build system to Vite for improved developer experience ([ae0fe46](https://github.com/Udixio/UI/commit/ae0fe46))

### 🩹 Fixes

- **tailwind:** enable SSR in Vite build configuration ([d85e3a9](https://github.com/Udixio/UI/commit/d85e3a9))

### ❤️ Thank You

- Joël VIGREUX

## 0.3.7 (2025-07-25)

### 🩹 Fixes

- **tailwind:** add `styleFilePath` option for custom style file resolution ([369d03f](https://github.com/Udixio/UI/commit/369d03f))

### ❤️ Thank You

- Joël VIGREUX

## 0.3.6 (2025-07-25)

### 🩹 Fixes

- **tailwind:** enhance plugin error message and support additional file extensions ([ad22830](https://github.com/Udixio/UI/commit/ad22830))

### ❤️ Thank You

- Joël VIGREUX

## 0.3.5 (2025-07-25)

### 🧱 Updated Dependencies

- Updated theme to 0.4.1

## 0.3.4 (2025-07-25)

### 🩹 Fixes

- **theme:** switch to ES module exports and adjust package type ([7314ded](https://github.com/Udixio/UI/commit/7314ded))

### 🧱 Updated Dependencies

- Updated theme to 0.4.0

### ❤️ Thank You

- Joël VIGREUX

## 0.3.3 (2025-07-24)

### 🧱 Updated Dependencies

- Updated theme to 0.3.2

## 0.3.2 (2025-07-24)

### 🧱 Updated Dependencies

- Updated theme to 0.3.1

## 0.3.1 (2025-07-24)

### 🩹 Fixes

- **tailwind:** update `main` field in package.json and clean up index export ([14f3b7a](https://github.com/Udixio/UI/commit/14f3b7a))

### ❤️ Thank You

- Joël VIGREUX

## 0.3.0 (2025-07-24)

### 🚀 Features

- **package:** add `publishConfig` to package.json for public npm publishing ([40307c0](https://github.com/Udixio/UI/commit/40307c0))

### 🧱 Updated Dependencies

- Updated theme to 0.3.0

### ❤️ Thank You

- Joël VIGREUX

## 0.2.0 (2025-07-24)

### 🚀 Features

- **package:** add `repository` field to package.json files ([a05ca80](https://github.com/Udixio/UI/commit/a05ca80))

### 🧱 Updated Dependencies

- Updated theme to 0.2.0

### ❤️ Thank You

- Joël VIGREUX

## 0.1.0 (2025-07-24)

### 🚀 Features

- **theme, ui-react, tailwind:** enhance dependencies, Jest config, and Button component ([04e1d00](https://github.com/Udixio/UI/commit/04e1d00))
- **tailwind:** restructure packages and update dependencies ([0f62e58](https://github.com/Udixio/UI/commit/0f62e58))
- **tailwind:** refactor package structure and dependencies ([81b4640](https://github.com/Udixio/UI/commit/81b4640))
- **tailwind:** refactor plugin and integrate theme dependencies ([34501e3](https://github.com/Udixio/UI/commit/34501e3))
- **tailwind:** remove Tailwind library and update dependencies ([bd84038](https://github.com/Udixio/UI/commit/bd84038))
- **tailwind:** add initial Tailwind library setup ([8fd43f0](https://github.com/Udixio/UI/commit/8fd43f0))

### 🧱 Updated Dependencies

- Updated theme to 0.1.0

### ❤️ Thank You

- Joël VIGREUX