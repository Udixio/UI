import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const reactExamples = fileURLToPath(
  new URL('../../doc/src/examples/react/', import.meta.url),
);

/**
 * Every component example of the documentation. The motion examples are left out: what they show is a movement, which the
 * browser tests of `packages/motion` and `apps/doc` cover.
 */
export const scenes = readdirSync(reactExamples)
  .filter((file) => file.endsWith('.tsx') && !file.startsWith('motion-'))
  .map((file) => file.replace(/\.tsx$/, ''));
