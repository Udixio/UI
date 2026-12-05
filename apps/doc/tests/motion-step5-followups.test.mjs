// The follow-ups of gate 1/3 that the pages and the README carry (spec §3.7): checked on their sources, no browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('the scroll and pointer page and the README say that the element keeps its own style before the first move', () => {
  const sources = [
    ['src/pages/motion/_scrub.astro', read('../src/pages/motion/_scrub.astro')],
    ['packages/motion/README.md', read('../../../packages/motion/README.md')],
  ];
  for (const [name, source] of sources)
    assert.match(
      source,
      /before the first move[^.]*\bown style\b/i,
      `${name} does not say that the element keeps its own style before the first move`,
    );
});
