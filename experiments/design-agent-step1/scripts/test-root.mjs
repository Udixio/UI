// A temporary step 1 root for the tests: one brand, "demo", with the theme config of step 0's template
// brand, no kit files for arm A, and different kit files for arms B and C. The template and the shared
// install are step 0's, by path, as in the real experiment.
import { cpSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  REFERENCE_KIT_DIR,
  RUN_OPTIONS,
  SETS,
  STEP0_ROOT,
} from './experiment.mjs';

export const BRAND = 'demo';
// The files each arm's kit holds, relative to the kit; arm A's kit is empty.
export const KIT_FILES = {
  A: [],
  B: ['DESIGN.md', 'design/components.md', 'design/components/button.md'],
  C: ['DESIGN.md'],
};
// The options of createRun for runs under root.
export const runOptions = (root) => ({ ...RUN_OPTIONS, root });

export async function makeRoot(t) {
  const root = await mkdtemp(join(tmpdir(), 'design-agent-step1-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const brandDir = join(root, 'brands', BRAND);
  await mkdir(join(brandDir, 'kits'), { recursive: true });
  cpSync(
    join(STEP0_ROOT, 'brands', 'template', 'theme.config.ts'),
    join(brandDir, 'theme.config.ts'),
  );
  for (const [arm, files] of Object.entries(KIT_FILES)) {
    const kitDir = join(brandDir, 'kits', arm);
    await mkdir(kitDir, { recursive: true });
    if (files.length === 0) await writeFile(join(kitDir, '.gitkeep'), '');
    for (const file of files) {
      await mkdir(join(kitDir, file, '..'), { recursive: true });
      await writeFile(join(kitDir, file), `kit ${arm}: ${file}\n`);
    }
  }
  return root;
}

export const REFERENCE = 'demo';
// The files of the reference's kit, relative to it; its theme config is at the reference's root.
export const REFERENCE_KIT_FILES = [
  'DESIGN.md',
  'design/components.md',
  'design/components/button.md',
];
export const HEAD_LINE = '<link rel="preconnect" href="https://fonts.example">';
// The options of createRun for the reference set, with the runs under root.
export const referenceRunOptions = (root) => ({ ...SETS.ref.run, root });

// A temporary step 1 root with one reference, "demo": a kit, a theme config, a head.html, a request,
// and no brands/ directory.
export async function makeReferenceRoot(t) {
  const root = await mkdtemp(join(tmpdir(), 'design-agent-step1-ref-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const referenceDir = join(root, 'references', REFERENCE);
  await mkdir(referenceDir, { recursive: true });
  await writeFile(join(referenceDir, 'head.html'), `${HEAD_LINE}\n`);
  await writeFile(join(referenceDir, 'request.md'), 'The request.\n');
  await writeFile(
    join(referenceDir, 'theme.config.ts'),
    'kit: theme.config.ts\n',
  );
  for (const file of REFERENCE_KIT_FILES) {
    const path = join(referenceDir, REFERENCE_KIT_DIR, file);
    await mkdir(join(path, '..'), { recursive: true });
    await writeFile(path, `kit: ${file}\n`);
  }
  return root;
}
