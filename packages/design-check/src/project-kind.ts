// What a project's package.json says about it: its framework, its build tool and the libraries the design checks care about.

/** The part of a package.json that dependencies are read from. */
export interface PackageManifest {
  readonly dependencies?: Readonly<Record<string, string>>;
  readonly devDependencies?: Readonly<Record<string, string>>;
  readonly peerDependencies?: Readonly<Record<string, string>>;
}

export type Framework = 'angular' | 'svelte' | 'react' | 'vue' | 'unknown';

// The first of these packages a project depends on gives its framework: SvelteKit and Angular projects can also carry
// react for a tool, and the framework is the one the pages are written in.
const FRAMEWORKS: readonly (readonly [Framework, string])[] = [
  ['angular', '@angular/core'],
  ['svelte', 'svelte'],
  ['react', 'react'],
  ['vue', 'vue'],
];
const UDIXIO_ADAPTER = /^@udixio\/ui-/;
// Other UI libraries and animation libraries: the plugin's migration skill and its animation rules look at them.
const OTHER_UI = [
  '@mui/material',
  'bootstrap',
  'antd',
  '@chakra-ui/react',
  '@mantine/core',
  '@radix-ui/themes',
  'primeng',
  '@angular/material',
  'vuetify',
];
const OTHER_ANIMATION = [
  'framer-motion',
  'motion',
  'gsap',
  'animejs',
  'react-spring',
];

/** What the checks read of a project. */
export interface ProjectKind {
  readonly framework: Framework;
  readonly vite: boolean;
  readonly tailwind: boolean;
  readonly theme: boolean;
  readonly motion: boolean;
  /** The @udixio/ui-* packages the project depends on. */
  readonly uiAdapters: readonly string[];
  readonly otherUi: readonly string[];
  readonly otherAnimation: readonly string[];
}

/** Reads a manifest: every dependency and dev dependency counts. */
export function detectProject(manifest: PackageManifest): ProjectKind {
  const names = new Set([
    ...Object.keys(manifest.dependencies ?? {}),
    ...Object.keys(manifest.devDependencies ?? {}),
  ]);
  const framework =
    FRAMEWORKS.find(([, name]) => names.has(name))?.[0] ?? 'unknown';
  return {
    framework,
    vite: names.has('vite'),
    tailwind: names.has('tailwindcss'),
    theme: names.has('@udixio/theme'),
    motion: names.has('@udixio/motion'),
    uiAdapters: [...names].filter((name) => UDIXIO_ADAPTER.test(name)).sort(),
    otherUi: OTHER_UI.filter((name) => names.has(name)),
    otherAnimation: OTHER_ANIMATION.filter((name) => names.has(name)),
  };
}
