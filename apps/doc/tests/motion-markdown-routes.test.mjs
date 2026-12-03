// The markdown mirrors of the motion pages (motion-markdown-routes.ts): what each one converts, where it is written, the
// note that a bare address starts with, and the line that names the other tabs of a feature. Plain Node loads the modules
// from their TypeScript sources.
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { markdownPath } from '../src/lib/motion-markdown.ts';
import { MOTION_NEEDS } from '../src/lib/motion-nav.ts';
import {
  bareNote,
  motionMirrors,
  siblingTabsNote,
} from '../src/lib/motion-markdown-routes.ts';

const ORIGIN = 'https://ui.udixio.fr';
const mirrorOf = (file) =>
  motionMirrors().find((mirror) => markdownPath(mirror.page) === file);
const pages = motionMirrors().map((mirror) => mirror.page);
const links = { origin: ORIGIN, hasMirror: (path) => pages.includes(path) };

test('every mirror is a markdown file of its own', () => {
  const files = motionMirrors().map((mirror) => markdownPath(mirror.page));
  assert.ok(files.every((file) => file.endsWith('.md')));
  assert.equal(new Set(files).size, files.length);
});

test('a framework reading is written next to its own page', () => {
  const mirror = mirrorOf('/angular/motion/loop/guide.md');
  assert.equal(mirror.source, '/angular/motion/loop/guide');
  assert.equal(mirror.page, '/angular/motion/loop/guide');
  assert.equal(mirror.bare, undefined);
});

test('a feature address without its tab has the default tab as its reading, in each framework', () => {
  const mirror = mirrorOf('/svelte/motion/loop.md');
  assert.equal(mirror.source, '/svelte/motion/loop/guide');
  assert.equal(mirror.page, '/svelte/motion/loop');
  assert.deepEqual(mirror.feature, {
    slug: 'loop',
    tab: 'guide',
    framework: 'svelte',
  });
});

test('each bare address is written at its own address, from a React reading', () => {
  const bare = motionMirrors().filter((mirror) => mirror.bare !== undefined);
  assert.ok(bare.length > 0);
  for (const mirror of bare) {
    assert.equal(markdownPath(mirror.page), `${mirror.bare}.md`);
    assert.ok(mirror.source.startsWith('/react/motion'), mirror.source);
  }
  const mirror = mirrorOf('/motion/loop.md');
  assert.equal(mirror.source, '/react/motion/loop/guide');
  assert.equal(mirror.bare, '/motion/loop');
  assert.equal(mirror.feature.framework, undefined);
});

test('a neutral page has one mirror, at its own address, and no tab to name', () => {
  assert.equal(mirrorOf('/motion/api.md').source, '/motion/api');
  assert.equal(mirrorOf('/motion/api.md').feature, undefined);
  assert.equal(mirrorOf('/motion.md').source, '/motion');
});

test('the note of a bare address names the same page in the other frameworks', () => {
  assert.equal(
    bareNote('/motion/loop', ORIGIN),
    `> The React reading of this page. The same page in HTML, Angular and Svelte: ${ORIGIN}/html/motion/loop.md, ${ORIGIN}/angular/motion/loop.md and ${ORIGIN}/svelte/motion/loop.md.`,
  );
});

test('a feature reading ends with its other tabs, each linked to its own mirror', () => {
  const note = siblingTabsNote(
    mirrorOf('/react/motion/presence/guide.md').feature,
    links,
  );
  assert.match(note, /^The other tabs of this page: /);
  assert.match(
    note,
    /\[Examples\]\(https:\/\/ui\.udixio\.fr\/react\/motion\/presence\/examples\.md\)/,
  );
  assert.doesNotMatch(note, /Guide/);
});

test('the other tabs of a bare feature are linked at the bare addresses of the tabs', () => {
  const note = siblingTabsNote(mirrorOf('/motion/presence.md').feature, links);
  assert.match(
    note,
    /\[Examples\]\(https:\/\/ui\.udixio\.fr\/motion\/presence\/examples\.md\)/,
  );
});

test('another tab without a mirror is linked at its address', () => {
  const note = siblingTabsNote(
    { slug: 'presence', tab: 'guide', framework: 'react' },
    { origin: ORIGIN, hasMirror: () => false },
  );
  assert.match(
    note,
    /\[Examples\]\(https:\/\/ui\.udixio\.fr\/react\/motion\/presence\/examples\)/,
  );
});

test('a feature with one tab has no line', () => {
  assert.equal(siblingTabsNote({ slug: 'emphasis', tab: 'guide' }, links), '');
});

test('llms.txt links every motion page of the navigation to its markdown mirror', () => {
  const text = readFileSync(
    new URL('../public/llms.txt', import.meta.url),
    'utf8',
  );
  assert.doesNotMatch(text, /HTML pages/);
  const navigated = MOTION_NEEDS.filter(
    (need) => need.nav !== false && !need.href.includes('#'),
  );
  for (const need of navigated) {
    assert.ok(text.includes(`${ORIGIN}${need.href}.md`), need.href);
  }
  const files = new Set(
    motionMirrors().map((mirror) => markdownPath(mirror.page)),
  );
  const linked = [
    ...text.matchAll(
      /\]\((https:\/\/ui\.udixio\.fr\/motion(?:[./][^)\s]*)?)\)/g,
    ),
  ].map((match) => match[1]);
  for (const link of linked) {
    assert.ok(link.endsWith('.md'), link);
    assert.ok(files.has(new URL(link).pathname), link);
  }
});
