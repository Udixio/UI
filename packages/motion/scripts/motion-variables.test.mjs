import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const packagesDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** The words of the `MOTION_VARIABLE_WORDS` array literal in a source file, in order. */
function variableWordsIn(relativePath) {
  const source = readFileSync(join(packagesDir, relativePath), 'utf8');
  const literal = /MOTION_VARIABLE_WORDS\s*=\s*\[([^\]]*)\]/.exec(source);
  assert.ok(literal, `${relativePath} declares MOTION_VARIABLE_WORDS`);
  return [...literal[1].matchAll(/'([^']*)'/g)].map((match) => match[1]);
}

test('the Tailwind plugin and the core hold the same words, in the same order', () => {
  assert.deepEqual(
    variableWordsIn('tailwind/src/plugins-tailwind/motion-name.ts'),
    variableWordsIn('motion/src/played-motion.ts'),
  );
});
