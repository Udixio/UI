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

test('the Limits page, the limits of the layout page and the README state the WebKit handover offset of a layout flight', () => {
  const section = (source, from, to) => {
    const start = source.indexOf(from);
    const end = source.indexOf(to, start + from.length);
    assert.ok(start >= 0 && end > start, `section "${from}" not found`);
    return source.slice(start, end);
  };
  const sources = [
    [
      'src/pages/motion/limits.astro',
      section(
        read('../src/pages/motion/limits.astro'),
        '<h2>Layout and shared elements</h2>',
        '<h2>Tokens and the manifest</h2>',
      ),
    ],
    [
      'src/pages/motion/_layout.astro',
      section(
        read('../src/pages/motion/_layout.astro'),
        'label="Limits"',
        '</Fact>',
      ),
    ],
    [
      'packages/motion/README.md',
      section(
        read('../../../packages/motion/README.md'),
        '### Current limits',
        '## Development',
      ),
    ],
  ];
  for (const [name, source] of sources) {
    const flat = source.replace(/\s+/g, ' ');
    assert.match(
      flat,
      /\b(WebKit|Safari)\b[^.]*a few milliseconds/,
      `${name} does not state the WebKit handover offset of a layout flight`,
    );
  }
});

test('the In view page says that an element in view when it is attached plays, and names playWhenVisible false for content above the fold', () => {
  const flat = read('../src/pages/motion/_reveal.astro').replace(/\s+/g, ' ');
  assert.match(
    flat,
    /element that is in view when it is attached plays too/,
    'the In view page does not say that an element in view when it is attached plays',
  );
  assert.match(
    flat,
    /<code>playWhenVisible<\/code> to <code>false<\/code>: it rests where it is/,
    'the In view page does not name playWhenVisible false for content above the fold',
  );
});

test('the fixture step5-triggers no longer says that an element in view at attach does not play', () => {
  assert.doesNotMatch(
    read('../src/pages/motion/fixtures/step5-triggers.astro'),
    /in view at attach does not play/,
    'the fixture still says that an element in view at attach does not play',
  );
});
