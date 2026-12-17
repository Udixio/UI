// What step 1 is, for the step 0 scripts it reuses: its root, the arms that replace v1..v4, the
// brands, and where the template and the shared install are (step 0's, by path). Step 1 has two sets:
// the fictional brands (brands/, runs/) and the references (references/, runs-ref/), chosen on the
// command line of the entry points with `--set ref` (see parseSet).
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXPERIMENT_ROOT as STEP0_ROOT } from '../../design-agent-step0/scripts/new-run.mjs';

const here = dirname(fileURLToPath(import.meta.url));
export const ROOT = resolve(here, '..');
export { STEP0_ROOT };

// A theme only, B DESIGN.md and component files, C DESIGN.md only (the plan's Global Constraints).
export const ARMS = ['A', 'B', 'C'];
export const BRANDS = ['brindille', 'halde'];

// The reference set (plan 2026-12-02-design-agent-step1-references): the real products to match, the
// arms P (the plugin's protocol: its kit is copied into the run) and N (no plugin: no kit), and the
// two pages the client asks for.
export const REFERENCES = ['stripe', 'revolut', 'plausible'];
export const REFERENCE_ARMS = ['P', 'N'];
export const REFERENCE_PAGES = ['home', 'key'];
// The arm that gets the kit of the reference.
export const KIT_ARM = 'P';
// Under references/<ref>/: the kit, the head lines, the real page captures (shots/<page>/).
export const REFERENCE_KIT_DIR = 'kit';
export const REFERENCE_SHOTS_DIR = 'shots';

// The options of createRun and of its command line: runs and brands are step 1's, the template and
// the shared install (node_modules) are step 0's.
export const RUN_OPTIONS = {
  root: ROOT,
  templateDir: join(STEP0_ROOT, 'template'),
  sharedDir: join(STEP0_ROOT, 'shared'),
};

// The options of collect and of its command line.
export const COLLECT_OPTIONS = { root: ROOT, brands: BRANDS, variants: ARMS };

// The sets, by name: what each entry point passes to the step 0 module it calls. A reference's kit and
// its theme.config.ts go to the arm P only; the arm N keeps the template's theme and gets no kit. The
// reference's head.html goes to every run of that reference.
export const SETS = {
  brands: {
    run: { ...RUN_OPTIONS, variantLabel: 'arm' },
    collect: COLLECT_OPTIONS,
    capture: { root: ROOT, runCache: true },
  },
  ref: {
    run: {
      ...RUN_OPTIONS,
      runsDir: 'runs-ref',
      brandsDir: 'references',
      kitDirOf: (referenceDir, arm) =>
        arm === KIT_ARM ? join(referenceDir, REFERENCE_KIT_DIR) : null,
      themeVariants: [KIT_ARM],
      requireTheme: false,
      brandLabel: 'reference',
      variantLabel: 'arm',
      screenLabel: 'page',
      usagePrefix: 'node scripts/new-run.mjs --set ref',
    },
    collect: {
      root: ROOT,
      brands: REFERENCES,
      variants: REFERENCE_ARMS,
      runsDir: 'runs-ref',
      shotsDir: 'shots-ref',
      logDir: 'log-ref',
      scrollThrough: true,
    },
    capture: {
      root: ROOT,
      runCache: true,
      shotsDir: 'shots-ref',
      scrollThrough: true,
    },
  },
};

// Splits `--set <name>` off the arguments of an entry point: the set (brands by default) and the
// other arguments in their order. An unknown set is an error.
export function parseSet(argv) {
  const at = argv.indexOf('--set');
  if (at === -1) return { set: 'brands', args: argv };
  const set = argv[at + 1];
  if (!Object.hasOwn(SETS, set))
    throw new Error(
      `unknown set "${set ?? ''}": use ${Object.keys(SETS).join(' or ')}`,
    );
  return { set, args: [...argv.slice(0, at), ...argv.slice(at + 2)] };
}

// The options of an entry point for the set its arguments name, and the arguments left.
export function setOptions(argv, entry) {
  const { set, args } = parseSet(argv);
  return { options: SETS[set][entry], args };
}
