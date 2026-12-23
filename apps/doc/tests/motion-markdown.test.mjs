// The markdown mirror of a motion page (motion-markdown.ts): the article of the built HTML, read as a reader reads it.
// Plain Node loads the converter from its TypeScript source.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motionPageMarkdown } from '../src/lib/motion-markdown.ts';

const links = {
  origin: 'https://ui.udixio.fr',
  hasMirror: (path) => path === '/motion/glossary',
};

const PAGE = `<!doctype html>
<html lang="en"><body>
<header><nav><a href="/motion">Motion</a></nav></header>
<main><article>
<p data-markdown-ignore>Motion / React</p>
<h1>Loop</h1>
<p>Loop plays a motion without end, and <a href="/motion/glossary#term-keyframes">keyframes</a> set its path. Read <a href="#api">the API</a> first.</p>
<section data-view="code" data-framework="react">
<pre class="astro-code" data-language="tsx"><code><span class="line">defineMotion('spin', { keyframes: [{ rotate: 0 }, { rotate: 360 }] })</span></code></pre>
</section>
<section data-view="code" data-framework="angular" hidden>
<pre class="astro-code" data-language="ts"><code><span class="line">udxLoop='spin'</span></code></pre>
</section>
<section data-view="code" data-framework="svelte" hidden>
<pre class="astro-code" data-language="svelte"><code><span class="line">&lt;div {@attach motion({ loop: 'spin' })}&gt;</span></code></pre>
</section>
<section data-view="code" data-framework="html" hidden>
<pre class="astro-code" data-language="html"><code><span class="line">&lt;div data-motion-loop="spin"&gt;</span></code></pre>
</section>
<section data-view="preview"><button type="button">Play</button></section>
<p>A motion <span class="block">pauses</span><span class="block">on hover</span></p>
<table>
<caption>Options</caption>
<thead><tr><th>Name</th><th>Default</th></tr></thead>
<tbody><tr><td><code>duration</code></td><td>1<span class="block">second</span></td></tr></tbody>
</table>
<dl><dt>Pause</dt><dd>Stops the motion where it is.</dd></dl>
<details><summary>More</summary><p>Hidden text is shown.</p></details>
<ul><li><h3>Show and hide</h3><p>Take it when an element appears.</p></li></ul>
<p hidden>Not read.</p>
<p><span aria-hidden="true">*</span><span class="sr-only">Keyframes</span></p>
<div role="tablist"><span role="tab">React</span></div>
<script>console.log('not read');</script>
<div data-markdown-ignore><a href="/react/motion/loop">Switch framework</a></div>
</article></main></body></html>`;

const EXPECTED = [
  '# Loop',
  '',
  'Loop plays a motion without end, and [keyframes](https://ui.udixio.fr/motion/glossary.md#term-keyframes) set its path. Read the API first.',
  '',
  '**React**',
  '',
  '```tsx',
  "defineMotion('spin', { keyframes: [{ rotate: 0 }, { rotate: 360 }] })",
  '```',
  '',
  '**Angular**',
  '',
  '```ts',
  "udxLoop='spin'",
  '```',
  '',
  '**Svelte**',
  '',
  '```svelte',
  "<div {@attach motion({ loop: 'spin' })}>",
  '```',
  '',
  '**HTML**',
  '',
  '```html',
  '<div data-motion-loop="spin">',
  '```',
  '',
  'A motion\\',
  'pauses\\',
  'on hover',
  '',
  'Options',
  '',
  '| Name       | Default   |',
  '| ---------- | --------- |',
  '| `duration` | 1; second |',
  '',
  '- **Pause**: Stops the motion where it is.',
  '',
  'More',
  '',
  'Hidden text is shown.',
  '',
  '### Show and hide',
  '',
  'Take it when an element appears.',
  '',
  'Keyframes',
  '',
].join('\n');

test('an article becomes markdown: its prose, a fenced block per framework and its table', async () => {
  assert.equal(await motionPageMarkdown(PAGE, links), EXPECTED);
});

test('the code of a neutral page is fenced in each framework, with the language of its pre', async () => {
  const markdown = await motionPageMarkdown(PAGE, links);
  assert.deepEqual(
    [...markdown.matchAll(/^```(\w+)$/gm)].map((match) => match[1]),
    ['tsx', 'ts', 'svelte', 'html'],
  );
});

test('a code panel of a framework is named with it, before its code', async () => {
  const markdown = await motionPageMarkdown(PAGE, links);
  assert.deepEqual(
    [...markdown.matchAll(/^\*\*(\w+)\*\*\n\n```(\w+)$/gm)].map((match) => [
      match[1],
      match[2],
    ]),
    [
      ['React', 'tsx'],
      ['Angular', 'ts'],
      ['Svelte', 'svelte'],
      ['HTML', 'html'],
    ],
  );
});

test('a link to a page with a mirror is written to the mirror, and any other link keeps its address', async () => {
  const markdown = await motionPageMarkdown(
    '<article><p><a href="/motion/glossary">Glossary</a>, <a href="/motion/limits">Limits</a> and <a href="https://example.com/a">Example</a>.</p></article>',
    links,
  );
  assert.equal(
    markdown,
    '[Glossary](https://ui.udixio.fr/motion/glossary.md), [Limits](https://ui.udixio.fr/motion/limits) and [Example](https://example.com/a).\n',
  );
});

test('a protocol-relative link, and the query, hash and trailing slash of a link, are kept in its absolute form', async () => {
  assert.equal(
    await motionPageMarkdown(
      '<article><p><a href="//cdn.example/x">a</a> <a href="/motion/glossary/?x=1#term">b</a> <a href="/motion/glossary/">c</a> <a href="/motion/limits#rules">d</a></p></article>',
      links,
    ),
    '[a](//cdn.example/x) [b](https://ui.udixio.fr/motion/glossary.md?x=1#term) [c](https://ui.udixio.fr/motion/glossary.md) [d](https://ui.udixio.fr/motion/limits#rules)\n',
  );
});

test('a relative link is refused: a mirror is read on its own', async () => {
  await assert.rejects(
    motionPageMarkdown('<article><p><a href="../x">x</a></p></article>', links),
    /is relative/,
  );
});

test('two inline elements that the page sets side by side are separate words, a word that markup splits is not', async () => {
  assert.equal(
    await motionPageMarkdown(
      '<article><p><span>A</span><span>B</span> and <em>un</em>believable</p></article>',
      links,
    ),
    'A B and *un*believable\n',
  );
});

test('a page with no article is converted from its main element', async () => {
  assert.equal(
    await motionPageMarkdown(
      '<main><h1>Motion</h1><p>Intro.</p></main>',
      links,
    ),
    '# Motion\n\nIntro.\n',
  );
});

test('a page with neither an article nor a main element is refused', async () => {
  await assert.rejects(
    motionPageMarkdown('<div><p>Text</p></div>', links),
    /no article or main element/,
  );
});

test('the article marked as the root is the page, even after an article-shaped card', async () => {
  assert.equal(
    await motionPageMarkdown(
      '<main><article><ul><li><h3>Card</h3><p>x</p></li></ul></article><article data-markdown-root><h1>Real</h1><p>Body.</p></article></main>',
      links,
    ),
    '# Real\n\nBody.\n',
  );
});

test('a list of links to the sections of the page is a table of contents, which the markdown leaves out', async () => {
  assert.equal(
    await motionPageMarkdown(
      '<article><h2>Contents</h2><ul><li><a href="#a">A</a></li><li><a href="#b">B</a></li></ul><p>Text.</p></article>',
      links,
    ),
    '## Contents\n\nText.\n',
  );
});

test('a list of cards without headings stays a list', async () => {
  assert.equal(
    await motionPageMarkdown(
      '<article><ul><li><p>one</p></li><li><p>two</p></li></ul></article>',
      links,
    ),
    '- one\n\n- two\n',
  );
});

test('an ordered list of cards with headings becomes sections, each under its heading', async () => {
  assert.equal(
    await motionPageMarkdown(
      '<article><ol><li><h3>Show</h3><p>Take it.</p></li><li><h3>Hide</h3><p>Leave it.</p></li></ol></article>',
      links,
    ),
    '### Show\n\nTake it.\n\n### Hide\n\nLeave it.\n',
  );
});

test('a pre with no code element is fenced with the language of the page', async () => {
  assert.equal(
    await motionPageMarkdown(
      '<article><pre data-language="ts">plain text</pre></article>',
      links,
    ),
    '```ts\nplain text\n```\n',
  );
});

test('a data-title label is a bold paragraph', async () => {
  assert.equal(
    await motionPageMarkdown(
      '<article><div><p data-title>Parameters</p><p>text</p></div></article>',
      links,
    ),
    '**Parameters**\n\ntext\n',
  );
});

test('a definition with blocks is a bold term, then its blocks; one with text is a list item', async () => {
  assert.equal(
    await motionPageMarkdown(
      '<article><dl><dt>Reduced motion</dt><dd><p>First.</p><p>Second.</p></dd><dt>Pause</dt><dd>Stops.</dd></dl></article>',
      links,
    ),
    '**Reduced motion**\n\nFirst.\n\nSecond.\n\n- **Pause**: Stops.\n',
  );
});
