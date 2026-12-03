// The markdown mirrors of the motion pages (motion-markdown-routes.ts): what each one converts, where it is written, and the
// note that a bare address starts with. Plain Node loads the modules from their TypeScript sources.
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bareNote, motionMirrors } from '../src/lib/motion-markdown-routes.ts';

const ORIGIN = 'https://ui.udixio.fr';
const mirrorOf = (target) =>
  motionMirrors().find((mirror) => mirror.target === target);

test('every mirror is a markdown file of its own', () => {
  const targets = motionMirrors().map((mirror) => mirror.target);
  assert.ok(targets.every((target) => target.endsWith('.md')));
  assert.equal(new Set(targets).size, targets.length);
});

test('a framework reading is written next to its own page', () => {
  assert.deepEqual(mirrorOf('/angular/motion/loop/guide.md'), {
    source: '/angular/motion/loop/guide',
    target: '/angular/motion/loop/guide.md',
  });
});

test('a feature address without its tab has the default tab as its reading, in each framework', () => {
  assert.deepEqual(mirrorOf('/svelte/motion/loop.md'), {
    source: '/svelte/motion/loop/guide',
    target: '/svelte/motion/loop.md',
  });
});

test('each bare address is written at its own address, from a React reading', () => {
  const bare = motionMirrors().filter((mirror) => mirror.bare !== undefined);
  assert.ok(bare.length > 0);
  for (const mirror of bare) {
    assert.equal(mirror.target, `${mirror.bare}.md`);
    assert.ok(mirror.source.startsWith('/react/motion'), mirror.source);
  }
  assert.deepEqual(mirrorOf('/motion/loop.md'), {
    source: '/react/motion/loop/guide',
    target: '/motion/loop.md',
    bare: '/motion/loop',
  });
});

test('a neutral page has one mirror, at its own address', () => {
  assert.deepEqual(mirrorOf('/motion/api.md'), {
    source: '/motion/api',
    target: '/motion/api.md',
  });
  assert.deepEqual(mirrorOf('/motion.md'), {
    source: '/motion',
    target: '/motion.md',
  });
});

test('the note of a bare address names the same page in the other frameworks', () => {
  assert.equal(
    bareNote('/motion/loop', ORIGIN),
    `> The React reading of this page. The same page in HTML, Angular and Svelte: ${ORIGIN}/html/motion/loop.md, ${ORIGIN}/angular/motion/loop.md and ${ORIGIN}/svelte/motion/loop.md.`,
  );
});

test('llms.txt links every motion page to its markdown mirror', () => {
  const targets = new Set(motionMirrors().map((mirror) => mirror.target));
  const text = readFileSync(
    new URL('../public/llms.txt', import.meta.url),
    'utf8',
  );
  assert.doesNotMatch(text, /HTML pages/);
  const links = [
    ...text.matchAll(
      /\]\((https:\/\/ui\.udixio\.fr\/motion(?:[./][^)\s]*)?)\)/g,
    ),
  ].map((match) => match[1]);
  assert.ok(links.length >= 20, `${links.length} motion links`);
  for (const link of links) {
    assert.ok(link.endsWith('.md'), link);
    assert.ok(targets.has(new URL(link).pathname), link);
  }
});
