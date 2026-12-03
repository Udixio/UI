// The markdown mirror of a motion page (motion-markdown.ts): the article of the built HTML, read as a reader reads it.
// Plain Node loads the converter from its TypeScript source.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motionPageMarkdown } from '../src/lib/motion-markdown.ts';

const links = {
  origin: 'https://ui.udixio.fr',
  hasMirror: (path) => path === '/motion/glossary',
};

/** A page as the build writes it: the chrome around the article, a neutral page's code in each framework, a live demo. */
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
<pre class="astro-code" data-language="ts"><code><span class="line">udxMotion('spin')</span></code></pre>
</section>
<section data-view="code" data-framework="svelte" hidden>
<pre class="astro-code" data-language="svelte"><code><span class="line">&lt;div use:motion={'spin'}&gt;</span></code></pre>
</section>
<section data-view="code" data-framework="html" hidden>
<pre class="astro-code" data-language="html"><code><span class="line">&lt;div data-motion="spin"&gt;</span></code></pre>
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
  '```tsx',
  "defineMotion('spin', { keyframes: [{ rotate: 0 }, { rotate: 360 }] })",
  '```',
  '',
  '```ts',
  "udxMotion('spin')",
  '```',
  '',
  '```svelte',
  "<div use:motion={'spin'}>",
  '```',
  '',
  '```html',
  '<div data-motion="spin">',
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
