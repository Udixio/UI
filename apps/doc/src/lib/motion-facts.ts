/**
 * The facts of @udixio/motion that the documentation prints: how to install it per framework, the weight of each entry and
 * of each adapter, and the browsers it supports with what degrades on the oldest of them.
 *
 * The weights are measured by `packages/motion/scripts/size-report.mjs` and committed in `packages/motion/size-report.json`
 * (a node test fails when that file is stale). They are gzipped sizes of what the bundles weigh. The lines of
 * `.size-limit.mjs` measure and limit nothing, and are not printed.
 *
 * The browsers are the oldest releases of browserslist's `defaults` query, the support rule of the package, and the first
 * release of each engine that has a feature the package falls back from. Every version below is cited where it is written.
 */
// The measures are committed in the repository and not published with the package, so they are read by path.
// eslint-disable-next-line @nx/enforce-module-boundaries
import sizeReport from '../../../../packages/motion/size-report.json' with { type: 'json' };
import type { ExampleFramework } from '@/stores/exampleFrameworkStore';

export const FRAMEWORK_LABELS: Record<ExampleFramework, string> = {
  html: 'HTML',
  react: 'React',
  angular: 'Angular',
  svelte: 'Svelte',
};

/**
 * The sentence that ends a reading's description: what the reader's framework brings to the motion. One per framework,
 * the same on every page of the reading (framework-urls spec §2.9).
 */
export const FRAMEWORK_LINES: Record<ExampleFramework, string> = {
  html: 'In plain HTML, with data-motion attributes and no framework.',
  react:
    'In React, with the Motion and Presence components and the hooks of @udixio/ui-react.',
  angular: 'In Angular, with the directives of @udixio/ui-angular.',
  svelte: 'In Svelte, with the attachments of @udixio/ui-svelte.',
};

/**
 * The install command per framework: `@udixio/motion`, then the adapter, and `@udixio/core` where the adapter declares it as
 * a peer dependency (ui-angular and ui-svelte; ui-react depends on it). `animejs` is a dependency of @udixio/motion, so it
 * comes with it. The adapter adds `Motion`, `Presence` and `useMotion` in React, the `udxMotion` directive, or the `motion`
 * attachment.
 * Sources: packages/ui-angular/package.json and packages/ui-svelte/package.json (peerDependencies), packages/ui-react/package.json.
 */
export const INSTALL: Record<ExampleFramework, string> = {
  html: 'npm i @udixio/motion',
  react: 'npm i @udixio/motion @udixio/ui-react',
  angular: 'npm i @udixio/motion @udixio/core @udixio/ui-angular',
  svelte: 'npm i @udixio/motion @udixio/core @udixio/ui-svelte',
};

/** A weight in kB with one decimal, as size-limit prints it: `14.1 kB`. */
export function formatKb(bytes: number): string {
  return `${Number((bytes / 1000).toFixed(1))} kB`;
}

type SizeReport = {
  node: string;
  entries: Record<string, number>;
  adapters: Record<'react' | 'angular' | 'svelte', number>;
  plainPage: { requests: number; bytes: number; gzipBytes: number };
};
const report = sizeReport as SizeReport;

/**
 * What a page without a bundler loads on the reference page of the measure, which maps the main entry, presets and layout: the
 * files those entries load at once, one file per module, as requests, raw bytes and gzipped bytes. These are not a bundle's
 * figures, and a page that maps fewer entries loads fewer files: the loading page says why.
 */
export const PLAIN_PAGE: SizeReport['plainPage'] = report.plainPage;

/** The measured gzipped size of an entry, in bytes, by its name in `size-report.json`. */
function measuredOf(name: string): number {
  const bytes = report.entries[name];
  if (bytes === undefined)
    throw new Error(
      `motion-facts: no measured size named "${name}" in packages/motion/size-report.json`,
    );
  return bytes;
}

/** The measured gzipped size of the core, as the root page prints it. */
export const coreWeight = formatKb(measuredOf('core'));

/** How an entry reaches a page: the core itself, loaded by the core the first time a motion needs it, or imported by you. */
export type EntryLoad = 'core' | 'auto' | 'import';

export type MotionEntry = {
  /** The import path. */
  path: string;
  /** Its name in `size-report.json` and `.size-limit.mjs`. */
  name: string;
  load: EntryLoad;
  /** The slugs of the needs it serves (`MOTION_NEEDS`). */
  needs: string[];
  /** Its gzipped size, in bytes, as measured. */
  bytes: number;
};

const entry = (
  name: string,
  path: string,
  load: EntryLoad,
  needs: string[] = [],
): MotionEntry => ({
  path,
  name,
  load,
  needs,
  bytes: measuredOf(name),
});

/**
 * Every entry of the package that a page can name, in the order a reader meets them: the core, the entries the core loads
 * on first use (`packages/motion/src/feature-loader.ts`, `axis-split-loader.ts` and `layout-loader.ts`), then those you import. The check below
 * makes a new entry of `size-report.json` fail until it is listed here.
 */
export const MOTION_ENTRIES: MotionEntry[] = [
  entry('core', '@udixio/motion', 'core', [
    'presence',
    'emphasis',
    'reveal',
    'accessibility',
  ]),
  entry('states', '@udixio/motion/states', 'auto'),
  entry('drivers', '@udixio/motion/drivers', 'auto'),
  entry('attributes', '@udixio/motion/attributes', 'auto'),
  entry('axis-split', '@udixio/motion/axis-split', 'auto'),
  entry('inserted', '@udixio/motion/inserted', 'import'),
  entry('layout', '@udixio/motion/layout', 'auto', [
    'layout',
    'lists',
    'shared-elements',
  ]),
  entry('value', '@udixio/motion/value', 'auto', ['values', 'counters']),
  entry('sequence', '@udixio/motion/sequence', 'auto', ['sequences']),
  entry('gesture', '@udixio/motion/gesture', 'auto', ['gestures']),
  entry('text', '@udixio/motion/text', 'auto', ['text']),
  entry('svg', '@udixio/motion/svg', 'import', ['svg']),
  entry('animate', '@udixio/motion/animate', 'import', ['animate']),
  entry('scope', '@udixio/motion/scope', 'import', ['inspect']),
  entry('presets', '@udixio/motion/presets', 'import', [
    'presence',
    'lists',
    'loop',
  ]),
  entry('preset-specs', '@udixio/motion/preset-specs', 'import'),
  entry('motion-css', '@udixio/motion/motion.css', 'import', [
    'tokens',
    'per-breakpoint',
  ]),
  entry('policy', '@udixio/motion/policy', 'import', ['accessibility']),
  entry('active', '@udixio/motion/active', 'import'),
  entry('manifest', '@udixio/motion/manifest', 'import', ['api']),
  entry('loaders', '@udixio/motion/loaders', 'import'),
  entry('testing', '@udixio/motion/testing', 'import'),
  entry('waapi', '@udixio/motion/providers/waapi', 'import'),
  entry('animejs', '@udixio/motion/providers/animejs', 'import'),
];

/** The measures of `size-report.json` that project several entries at once: a page does not name them, so they are not listed. */
export const PROJECTIONS: ReadonlySet<string> = new Set(['core-new']);

for (const name of Object.keys(report.entries)) {
  if (PROJECTIONS.has(name)) continue;
  if (!MOTION_ENTRIES.some((listed) => listed.name === name)) {
    throw new Error(
      `motion-facts: "${name}" is measured in size-report.json but not listed in MOTION_ENTRIES`,
    );
  }
}

/**
 * The adapters' motion parts, on top of the core, gzipped: `size-report.mjs` bundles each one with esbuild, on its source,
 * with `@udixio/*` and the framework external. An application's own bundle can differ (Angular's compiler and Svelte's
 * compiler are not run).
 */
export const ADAPTERS = [
  { name: 'React', package: '@udixio/ui-react', bytes: report.adapters.react },
  {
    name: 'Angular',
    package: '@udixio/ui-angular',
    bytes: report.adapters.angular,
  },
  {
    name: 'Svelte',
    package: '@udixio/ui-svelte',
    bytes: report.adapters.svelte,
  },
];

type Engine = 'Chrome' | 'Firefox' | 'Safari';

/**
 * The oldest release of each browser the package supports: the oldest version of its browserslist `defaults` query
 * (`> 0.5%, last 2 versions, Firefox ESR, not dead`), read in docs/motion/research/R1-native-support.md §0.1 (the query at
 * caniuse-lite 1.0.30001820, 2026-10-29). The rule is spec C13 (docs/superpowers/specs/2026-11-03-udixio-motion-design.md,
 * line 101); the same spec says R1 is the reference for versions (line 208). Chrome 109 is `chrome 109` (0.60%); Firefox 153
 * is `firefox 153 (ESR)`; Safari 26.6 is the older of `safari 27 26.6`; iOS Safari 18.5 is `ios_saf 18.5-18.7` (WebKit 621).
 * Caveat: `pnpm-lock.yaml` pins caniuse-lite 1.0.30001810, and `browserslist defaults` with that pin resolves to Firefox ESR 140
 * and Safari 26.5 instead. Re-check these figures whenever caniuse-lite is updated. The entries of `defaults` with no
 * browserslist data (Opera Mini, KaiOS, UC, QQ: R1 §0.1, group G0) cannot run these APIs and are not listed.
 */
export const MINIMUM_BROWSERS: {
  name: string;
  engine: Engine;
  version: number;
  note?: string;
}[] = [
  { name: 'Chrome', engine: 'Chrome', version: 109 },
  { name: 'Firefox', engine: 'Firefox', version: 153, note: 'ESR' },
  { name: 'Safari', engine: 'Safari', version: 26.6, note: 'macOS' },
  {
    name: 'iOS Safari',
    engine: 'Safari',
    version: 18.5,
    note: 'iPhone and iPad',
  },
];

type Feature = {
  name: string;
  /** The first stable release of each engine that has it, without a flag. */
  first: Record<Engine, number>;
  /** What the package does where the feature is missing, in a few words. */
  without: string;
};

/**
 * The features the package falls back from, with the first release of each engine that has one (R1 §1, the row named in
 * each comment; Safari's figure is the same on macOS and iOS in R1). Each `without` is what the package's README says it does.
 * `sibling-index()` is not here: the package does not use it (no match in packages/motion/src), so it has no fallback to state.
 */
export const FEATURES: Feature[] = [
  {
    // R1 §1 "linear() easing": Chrome 113, Firefox 112, Safari 17.2.
    name: 'linear() easing',
    first: { Chrome: 113, Firefox: 112, Safari: 17.2 },
    // README "Static CSS spring tokens": the stylesheet starts with cubic-bezier pairs and switches to linear() when accepted.
    without: 'eases fall back to a cubic-bezier pair',
  },
  {
    // R1 §1 "animation-timeline: scroll() / view()" and ViewTimeline: Chrome 115, Firefox 159, Safari 26.
    name: 'view timeline',
    first: { Chrome: 115, Firefox: 159, Safari: 26 },
    // README "Scrub" (the scroll link is made on a view timeline; where there is none, the element keeps its stylesheet state);
    // roadmap "Link to the scroll": "a stylesheet state where it has none".
    without: 'a scroll link keeps its stylesheet state',
  },
  {
    // R1 §1 "@property / CSS.registerProperty": Chrome 85, Firefox 128, Safari 16.4.
    name: '@property',
    first: { Chrome: 85, Firefox: 128, Safari: 16.4 },
    // README "Document motion scale": "A plain :root declaration supplies the same values in browsers without @property."
    without: 'a token keeps its :root value',
  },
];

/**
 * The features each minimum browser lacks, with the versions in which it lacks them (`from` the minimum, `to` the release
 * before the feature's first one). Computed from the two tables above, so a change to either is reflected here.
 */
export const DEGRADATIONS = MINIMUM_BROWSERS.map((browser) => ({
  browser,
  lacks: FEATURES.filter(
    (feature) => browser.version < feature.first[browser.engine],
  ).map((feature) => ({
    feature,
    from: String(browser.version),
    to: String(Math.ceil(feature.first[browser.engine]) - 1),
  })),
}));

/** The engines the browser suites ran on, as Playwright 1.64.0 installs them. Versions only: the suites are not counted here. */
export const VERIFIED_ENGINES = [
  { name: 'Chromium', version: '156.0.8078.4' },
  { name: 'Firefox', version: '157.0' },
  { name: 'WebKit', version: '27.2' },
];
export const verifiedWith = 'Playwright 1.64.0';
