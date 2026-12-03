// The root page's "What it does": its six blocks, their sentences, their cards and links, checked on the sources.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  MOTION_HOME_BLOCKS,
  MOTION_HOME_LEAD,
} from '../src/lib/motion-home.ts';
import { MOTION_NEEDS } from '../src/lib/motion-nav.ts';

const WORDS = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
  'twenty',
];

const cardSlugs = MOTION_HOME_BLOCKS.flatMap((block) =>
  block.cards.map((card) => card.slug),
);
const block = (id) =>
  MOTION_HOME_BLOCKS.find((candidate) => candidate.id === id);

test('six blocks, in the order of the questions, with their titles and sentences', () => {
  assert.equal(
    MOTION_HOME_LEAD,
    'A motion, a trigger, a target; then how to steer it, the tools beside it, and the system.',
  );
  assert.deepEqual(
    MOTION_HOME_BLOCKS.map(({ id, title, sentence }) => ({
      id,
      title,
      sentence,
    })),
    [
      {
        id: 'motion',
        title: 'What moves? The motion',
        sentence:
          'Keyframes and a timing, written once and named; seventeen come ready-made.',
      },
      {
        id: 'trigger',
        title: 'When? The trigger',
        sentence:
          'It plays when the element enters or leaves, when a value changes, when it scrolls into view, as the page scrolls, or all the time.',
      },
      {
        id: 'target',
        title: 'On what? The target',
        sentence:
          'One element, each item of a list, each piece of a text, an SVG stroke, two linked elements, or an element that changes place.',
      },
      {
        id: 'control',
        title: 'How to steer it?',
        sentence:
          'A handle plays, pauses and seeks one motion; a sequence does it for many.',
      },
      {
        id: 'tools',
        title: 'The tools apart',
        sentence:
          'Animate any CSS property now, follow a number, move an element with the pointer.',
      },
      {
        id: 'system',
        title: 'The system',
        sentence:
          'Tokens give every motion the same timing; reduced motion and the screen size change what plays.',
      },
    ],
  );
});

test('eighteen cards, each a page with a scene, each once', () => {
  assert.equal(cardSlugs.length, 18);
  assert.equal(
    new Set(cardSlugs).size,
    cardSlugs.length,
    'a card is listed twice',
  );
  const withScene = MOTION_NEEDS.filter((need) => need.scene !== undefined).map(
    (need) => need.slug,
  );
  assert.deepEqual([...cardSlugs].sort(), [...withScene].sort());
});

test('no card or link for a page that does not exist', () => {
  const absent = [
    'scroll',
    'page-transitions',
    'write-your-own',
    'handle',
    'hover-press',
  ];
  const links = MOTION_HOME_BLOCKS.flatMap((block) =>
    block.links.map((link) => link.slug),
  );
  for (const slug of [...cardSlugs, ...links]) {
    assert.ok(
      MOTION_NEEDS.some((need) => need.slug === slug),
      `${slug} is not a page`,
    );
    assert.ok(
      !absent.includes(slug),
      `${slug} is a page that does not exist yet`,
    );
  }
});

test('the cards of the trigger block carry the trigger names, and no chip', () => {
  assert.deepEqual(
    block('trigger').cards.map((card) => card.title),
    ['Presence', 'On change', 'In view', 'With the scroll', 'Loop'],
  );
  for (const id of ['trigger', 'target']) {
    for (const card of block(id).cards)
      assert.equal(card.chip, false, `${card.slug} shows a chip in ${id}`);
  }
});

test('the system block shows no chip, and the steering and tools blocks do', () => {
  for (const card of block('system').cards)
    assert.equal(card.chip, false, `${card.slug} shows a chip`);
  for (const id of ['control', 'tools']) {
    for (const card of block(id).cards)
      assert.equal(card.chip, true, `${card.slug} hides its chip in ${id}`);
  }
});

test('the block of the motion says the presets count of the package, and links to them', async () => {
  // The presets of the package: every one exported, with or without a verb (the presets page lists them all).
  const source = await readFile(
    new URL('../../../packages/motion/src/presets.ts', import.meta.url),
    'utf8',
  );
  const documented = source.match(
    /^export const \w+: MotionRef<'\w+', \w+>/gm,
  ).length;
  const motion = block('motion');
  assert.ok(documented > 0 && documented <= 20, `${documented} presets`);
  assert.ok(
    motion.sentence.includes(WORDS[documented]),
    `the sentence does not say "${WORDS[documented]}"`,
  );
  assert.deepEqual(motion.links, [
    { slug: 'presets', label: 'Browse the presets' },
  ]);
  assert.deepEqual(motion.cards, []);
});

test('the blocks promise no trigger that the code does not have', () => {
  for (const { title, sentence } of MOTION_HOME_BLOCKS) {
    assert.doesNotMatch(`${title} ${sentence}`, /\b(hover|focus|press)\b/i);
  }
});
