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

test('the layout page and the README say when the layout engine is asked for, and name loadLayoutEngine for a page that asks earlier', () => {
  const sources = [
    [
      'src/pages/motion/_layout.astro',
      read('../src/pages/motion/_layout.astro'),
    ],
    ['packages/motion/README.md', read('../../../packages/motion/README.md')],
  ];
  for (const [name, source] of sources) {
    const flat = source.replace(/\s+/g, ' ');
    assert.match(
      flat,
      /asked for as soon as the first element with a layout trigger is attached/,
      `${name} does not say when the layout engine is asked for`,
    );
    assert.match(
      flat,
      /while it downloads is shown with no flight/,
      `${name} does not say that a change made while the engine downloads is not flown`,
    );
    assert.match(
      flat,
      /calls[^.]*loadLayoutEngine\(\)[^.]*when it loads/,
      `${name} does not name loadLayoutEngine() for a page that asks earlier`,
    );
  }
});
