// The Animation side panel and the glossary's links to its pages: the menu, its labels and its terms, checked on the sources.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOTION_NEEDS, MOTION_SECTIONS } from '../src/lib/motion-nav.ts';
import { MOTION_GLOSSARY } from '../src/lib/motion-glossary.ts';

test('the side panel has ten sections in the order of the menu', () => {
  assert.deepEqual(
    MOTION_SECTIONS.map((section) => [
      section.category,
      section.pages.map((page) => page.label),
    ]),
    [
      [
        'Start',
        ['Overview', 'Getting started', 'How it works', 'Choosing an API'],
      ],
      ['Motions', ['Presets']],
      [
        'Triggers',
        [
          'Presence',
          'On change',
          'Hover, focus, press',
          'App states',
          'In view',
          'Scroll and pointer',
          'Loop',
        ],
      ],
      ['Targets', ['Lists', 'Text', 'SVG', 'Shared elements', 'Layout']],
      ['Control', ['Sequences']],
      ['Tools', ['Animate now', 'Values']],
      ['Interactions', ['Gestures']],
      [
        'System',
        ['Tokens', 'Accessibility', 'Per breakpoint', 'Loading and weight'],
      ],
      [
        'Recipes',
        [
          'Dialog',
          'Toasts',
          'Accordion',
          'Tab indicator',
          'Navigation menu',
          'Pinned scene',
          'Scroll steps',
        ],
      ],
      [
        'Reference',
        ['API', 'Glossary', 'Troubleshooting', 'Inspect and revert', 'Limits'],
      ],
    ],
  );
});

test('no page of the menu is a page that does not exist yet', () => {
  const labels = MOTION_NEEDS.map((need) => need.label);
  for (const absent of [
    'Write your own',
    'The handle',
    'scrollTo',
    'Page transitions',
  ]) {
    assert.ok(!labels.includes(absent), absent);
  }
});

test('no section of the old menu remains', () => {
  const categories = MOTION_SECTIONS.map((section) => section.category);
  assert.ok(!categories.includes('Values, gestures, sequences'));
  assert.ok(!categories.includes('Functions'));
});

test('a glossary see-link to a page names it by the page label', () => {
  for (const term of MOTION_GLOSSARY) {
    if (!term.see || term.see.href.includes('#')) continue;
    const need = MOTION_NEEDS.find(
      (candidate) => candidate.href === term.see.href,
    );
    assert.ok(
      need,
      `${term.term} links to ${term.see.href}, which is no page of the menu`,
    );
    assert.equal(term.see.label, need.label, term.term);
  }
});

test('the glossary defines target, and its terms stay in alphabetical order', () => {
  const target = MOTION_GLOSSARY.find((term) => term.slug === 'target');
  assert.ok(target, 'a term with the slug target');
  assert.equal(target.term, 'target');
  const terms = MOTION_GLOSSARY.map((term) => term.term);
  assert.deepEqual(terms, [...terms].sort());
});
