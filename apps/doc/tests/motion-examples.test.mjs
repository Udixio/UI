// The shape of the motion examples shown beside their preview (split blocks): checked on their sources, no browser.
// Review 7: Q1 (Getting started shows its attachment above the fold), Q2 + B6 (the equalizer), B7 (one container).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const root = new URL('../src/', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const lines = (source) => source.replace(/\n$/, '').split('\n');
const FILES = {
  html: (name) => `examples/html/${name}.html`,
  react: (name) => `examples/react/${name}.tsx`,
  angular: (name) => `examples/angular/${name}.ts`,
  svelte: (name) => `examples/svelte/${name}.svelte`,
};
/** The split code column shows about 54 characters at 1440 px (task-template.md §2): a longer line wraps. */
const MEASURE = 56;
/** A split code of 31 lines or more is folded to 24 (CodePreview, SPLIT_CODE_CAP_FROM). */
const FOLD = 24;

const assertMeasure = (path, source) => {
  for (const [index, line] of lines(source).entries()) {
    assert.ok(
      line.length <= MEASURE,
      `${path}:${index + 1} is ${line.length} characters (at most ${MEASURE})`,
    );
  }
};

test('Getting started: the file of step 3 shows its attachment above the fold, and step 2 is a module of its own', () => {
  const attach = {
    html: /data-motion="toast"/,
    react: /<Motion\b[^>]*$|name="toast"/,
    angular: /udxMotion="toast"/,
    svelte: /motion\('toast'\)/,
  };
  for (const [framework, file] of Object.entries(FILES)) {
    const path = file('motion-getting-started');
    const source = read(path);
    assertMeasure(path, source);
    const line =
      lines(source).findIndex((text) => attach[framework].test(text)) + 1;
    assert.ok(
      line > 0 && line <= FOLD - 2,
      `${path}: the attachment is on line ${line}, under the fold of ${FOLD} lines`,
    );
    // The toast stays until Undo: no timer (WCAG 2.2.1, an action must not leave by itself).
    assert.doesNotMatch(
      source,
      /setTimeout/,
      `${path}: the toast still leaves on a timer`,
    );
    if (framework === 'html') {
      // HTML keeps one file: the definition is in its module script.
      assert.match(source, /defineMotion\('toast'/, path);
      continue;
    }
    // The definition is not in the demo: it imports the module of step 2.
    assert.doesNotMatch(
      source,
      /defineMotion/,
      `${path}: the definition of step 2 is still in the demo`,
    );
    assert.match(
      source,
      /^\s*import '\.\/motion-toast';( \/\/ .*)?$/m,
      `${path}: the demo does not import the module of step 2`,
    );
    const module = `examples/${framework}/motion-toast.ts`;
    assert.ok(existsSync(new URL(module, root)), `${module} is missing`);
    assertMeasure(module, read(module));
    assert.match(read(module), /defineMotion\('toast'/, module);
  }
  // Step 2 shows the module itself, not a copy of it.
  assert.match(
    read('pages/motion/_getting-started.astro'),
    /motion-toast\.ts\?raw/,
  );
});

test('Loop: the equalizer beats every 800, 1100 and 1400 ms, from one definition, in every framework', () => {
  for (const file of Object.values(FILES)) {
    const path = file('motion-loop');
    const source = read(path);
    assertMeasure(path, source);
    assert.equal(
      source.match(/verb: 'loop'/g)?.length,
      1,
      `${path}: the three beats are not one definition`,
    );
    for (const duration of [800, 1100, 1400])
      assert.match(
        source,
        new RegExp(`\\b${duration}\\b`),
        `${path}: no beat of ${duration} ms`,
      );
    assert.doesNotMatch(
      source,
      /duration\.(medium4|long3|extraLong1)/,
      `${path}: a beat still takes a duration token`,
    );
  }
});

test('Hover and press: one attribute per trigger in HTML, the hover and press props in React, and no verb', () => {
  const html = 'examples/html/motion-hover-press.html';
  const react = 'examples/react/motion-hover-press.tsx';
  assert.match(read(html), /data-motion-hover="lift"/);
  assert.match(read(html), /data-motion-press="dip"/);
  assert.match(read(react), /\bhover="lift"/);
  assert.match(read(react), /\bpress="dip"/);
  assert.doesNotMatch(read(html) + read(react), /verb:|data-motion="/);
  const page = read('pages/motion/_hover-press.astro');
  assert.match(page, /MotionUsage name="motion-hover-press"/);
  assert.equal(
    page.match(/Arrives with step 5\/8\./g)?.length,
    8,
    'Angular and Svelte read the same sentence, in each of the four blocks',
  );
  assert.doesNotMatch(
    read('components/motion/root/define-sample.ts'),
    /verb/,
    'the home sample has no verb',
  );
});

test('Values and Sequences: every live example sits beside its code (split), and its code fits the column', () => {
  for (const page of ['values', 'sequences']) {
    const source = read(`pages/motion/_${page}.astro`);
    const usages = [...source.matchAll(/<MotionUsage\b([^>]*)>/g)].map(
      ([, attributes]) => attributes,
    );
    const live = usages.filter(
      (attributes) => !/live=\{false\}/.test(attributes),
    );
    assert.ok(
      live.length >= 2,
      `/motion/${page}: ${live.length} live examples`,
    );
    for (const attributes of live) {
      assert.match(
        attributes,
        /layout="split"/,
        `/motion/${page}: <MotionUsage${attributes}> keeps the Preview / Code switch`,
      );
    }
  }
  for (const name of ['motion-counters-plays', 'motion-sequences-timeline']) {
    for (const file of Object.values(FILES))
      assertMeasure(file(name), read(file(name)));
  }
});

test('Focus, hold: the markup names each trigger in one attribute, and the hold is an option', () => {
  const focusHtml = read('examples/html/motion-focus.html');
  const focusReact = read('examples/react/motion-focus.tsx');
  assert.match(focusHtml, /data-motion-focus="lift"/);
  assert.match(focusHtml, /data-motion-focus-within/);
  assert.match(focusReact, /focus=\{\{ motion: 'lift', within: true \}\}/);
  const holdHtml = read('examples/html/motion-hold-false.html');
  const holdReact = read('examples/react/motion-hold-false.tsx');
  assert.match(holdHtml, /data-motion-hover="wiggle"/);
  assert.match(holdHtml, /data-motion-hover-hold="false"/);
  assert.match(holdReact, /hover=\{\{ motion: 'wiggle', hold: false \}\}/);
  assert.doesNotMatch(holdHtml + holdReact, /verb:|data-motion="/);
  const page = read('pages/motion/_hover-press.astro');
  assert.match(page, /MotionUsage name="motion-focus"/);
  assert.match(page, /MotionUsage name="motion-hold-false"/);
});

test('App states: each state is named on the element, in HTML and in React, and the page reads its example', () => {
  const html = read('examples/html/motion-app-states.html');
  const react = read('examples/react/motion-app-states.tsx');
  assert.match(html, /data-motion-state-open="half-turn"/);
  assert.match(html, /data-motion-state-busy="dim"/);
  assert.match(html, /data-motion-state="/);
  assert.match(react, /states=\{\{ open: 'half-turn', busy: 'dim' \}\}/);
  assert.match(react, /state=\{\[open && 'open', busy && 'busy'\]\}/);
  assert.match(
    read('pages/motion/_app-states.astro'),
    /MotionUsage name="motion-app-states"/,
  );
  assert.match(
    read('pages/motion/_app-states.astro'),
    /Arrives with step 5\/8\./,
  );
});

test('Focus, hold, App states: each example is in HTML and React, and Angular and Svelte show the sentence', () => {
  for (const name of [
    'motion-focus',
    'motion-hold-false',
    'motion-app-states',
  ]) {
    for (const framework of ['html', 'react']) {
      const path = FILES[framework](name);
      assert.ok(existsSync(new URL(path, root)), `${path} is missing`);
    }
    for (const framework of ['angular', 'svelte']) {
      const path = FILES[framework](name);
      assert.ok(
        !existsSync(new URL(path, root)),
        `${path} must not exist: its reading shows "Arrives with step 5/8"`,
      );
    }
  }
});

test('Layout trigger, layout watch, shared element, stagger and split: each is in HTML and React, and Angular and Svelte show the sentence', () => {
  for (const name of [
    'motion-layout-trigger',
    'motion-layout-watch',
    'motion-shared-element',
    'motion-stagger',
    'motion-split',
  ]) {
    for (const framework of ['html', 'react']) {
      const path = FILES[framework](name);
      assert.ok(existsSync(new URL(path, root)), `${path} is missing`);
    }
    for (const framework of ['angular', 'svelte']) {
      const path = FILES[framework](name);
      assert.ok(
        !existsSync(new URL(path, root)),
        `${path} must not exist: its reading shows "Arrives with step 5/8"`,
      );
    }
  }
});

test('Layout trigger and watch: the trigger is one bare attribute, and watch names the value that changes the inline style', () => {
  const html = read('examples/html/motion-layout-trigger.html');
  const react = read('examples/react/motion-layout-trigger.tsx');
  assert.match(html, /data-motion-layout[\s>]/);
  assert.match(react, /<Motion\s+layout[\s/>]/);
  assert.doesNotMatch(html + react, /data-motion="|verb:|name="reflow"/);
  const watchHtml = read('examples/html/motion-layout-watch.html');
  const watchReact = read('examples/react/motion-layout-watch.tsx');
  assert.match(
    watchHtml,
    /data-motion-layout data-motion-layout-watch="|data-motion-layout-watch="[^"]*"[^>]*data-motion-layout|data-motion-layout[^>]*data-motion-layout-watch="/,
  );
  assert.match(watchReact, /layout=\{\{ watch: /);
  assert.match(watchReact, /style=\{\{ width: /);
  assert.doesNotMatch(
    watchHtml + watchReact,
    /data-motion="|verb:|name="reflow"/,
  );
});

test('Shared element: the key and the layout trigger are on the element, with no name', () => {
  const html = read('examples/html/motion-shared-element.html');
  const react = read('examples/react/motion-shared-element.tsx');
  assert.match(html, /data-motion-shared="album"/);
  assert.match(html, /data-motion-layout[\s>]/);
  assert.match(react, /shared="album"/);
  assert.match(react, /<Motion[\s\S]*?\blayout\b/);
  assert.doesNotMatch(html + react, /data-motion="|verb:|name="reflow"/);
});

test('Shared element: the two examples of the page each hold their own key, as two covers never share one', () => {
  // Both previews of a reading are on one page: a key held by both would leave one of them with no morph.
  const keysOf = (source) =>
    new Set(
      [...source.matchAll(/(?:data-motion-shared|shared)="([^"]+)"/g)].map(
        ([, key]) => key,
      ),
    );
  for (const framework of ['html', 'react']) {
    const extension = framework === 'html' ? 'html' : 'tsx';
    const first = keysOf(
      read(`examples/${framework}/motion-shared-elements.${extension}`),
    );
    const second = keysOf(
      read(`examples/${framework}/motion-shared-element.${extension}`),
    );
    assert.ok(first.size > 0 && second.size > 0);
    for (const key of second)
      assert.ok(
        !first.has(key),
        `${framework}: "${key}" is held by both examples`,
      );
  }
});

test('Stagger and split: the cascade and the pieces are options of the element, in HTML and in React', () => {
  const stagger = read('examples/html/motion-stagger.html');
  const staggerReact = read('examples/react/motion-stagger.tsx');
  assert.match(stagger, /data-motion-stagger="normal"/);
  assert.match(stagger, /data-motion-presence="rise"/);
  assert.match(staggerReact, /stagger="normal"/);
  assert.match(staggerReact, /presence="rise"/);
  const split = read('examples/html/motion-split.html');
  const splitReact = read('examples/react/motion-split.tsx');
  assert.match(split, /data-motion-in-view="rise"/);
  assert.match(split, /data-motion-split="words"/);
  assert.match(splitReact, /inView="rise"/);
  assert.match(splitReact, /split="words"/);
  assert.doesNotMatch(
    stagger + staggerReact + split + splitReact,
    /data-motion="|verb:|name="(cascade|reflow)/,
  );
});

test('The four pages show each new example, and Angular and Svelte read the sentence beside each one', () => {
  const pages = {
    '_layout.astro': ['motion-layout-trigger', 'motion-layout-watch'],
    '_shared-elements.astro': ['motion-shared-element'],
    '_lists.astro': ['motion-stagger'],
    '_text.astro': ['motion-split'],
  };
  for (const [page, examples] of Object.entries(pages)) {
    const source = read(`pages/motion/${page}`);
    for (const example of examples) {
      assert.match(
        source,
        new RegExp(`MotionUsage name="${example}"`),
        `${page} shows ${example}`,
      );
    }
    assert.equal(
      source.match(/Arrives with step 5\/8\./g)?.length,
      2 * examples.length,
      `${page}: Angular and Svelte read the sentence beside each new example`,
    );
  }
});

const FOUR_READINGS = ['html', 'react', 'angular', 'svelte'];

test('On change, In view, Pointer, Loop: each new example has its four files, in the four readings', () => {
  const names = [
    'motion-change',
    'motion-change-replay',
    'motion-in-view',
    'motion-pointer',
    'motion-loop-paused',
    'motion-loop-essential',
  ];
  for (const name of names) {
    for (const framework of FOUR_READINGS) {
      const path = FILES[framework](name);
      assert.ok(existsSync(new URL(path, root)), `${path} is missing`);
    }
  }
});

test('On change: the watched value is one attribute in HTML, one prop in React, one input in Angular and one key in Svelte', () => {
  assert.match(
    read('examples/html/motion-change.html'),
    /data-motion-change="refuse"/,
  );
  assert.match(
    read('examples/html/motion-change.html'),
    /data-motion-change-watch="0"/,
  );
  assert.match(
    read('examples/react/motion-change.tsx'),
    /change=\{\{ motion: 'refuse', watch: refusals \}\}/,
  );
  assert.match(read('examples/angular/motion-change.ts'), /udxChange="refuse"/);
  assert.match(
    read('examples/angular/motion-change.ts'),
    /\[udxChangeWatch\]="refusals\(\)"/,
  );
  assert.match(
    read('examples/svelte/motion-change.svelte'),
    /change: \{ watch: refusals \}/,
  );
});

test('On change: the replay is play({ trigger }) in the four readings, and the sentence stays', () => {
  const replay = {
    html: 'examples/html/motion-change-replay.html',
    react: 'examples/react/motion-change-replay.tsx',
    angular: 'examples/angular/motion-change-replay.ts',
    svelte: 'examples/svelte/motion-change-replay.svelte',
  };
  for (const path of Object.values(replay)) {
    assert.match(read(path), /play\(\{ trigger: 'change' \}\)/, path);
  }
});

test('In view, Pointer, Loop: each trigger names itself in its own syntax in the four readings, and no verb', () => {
  const expected = {
    'motion-in-view': [
      /data-motion-in-view="rise-in"/,
      /inView=\{\{ motion: 'rise-in', once: false \}\}/,
      /\[udxInView\]="\{ motion: 'rise-in', once: false \}"/,
      /inView: \{ motion: 'rise-in', once: false \}/,
    ],
    'motion-pointer': [
      /data-motion-pointer="sway"/,
      /pointer=\{\{ motion: 'sway', axis: 'x' \}\}/,
      /\[udxPointer\]="\{ motion: 'sway', axis: 'x' \}"/,
      /pointer: \{ motion: 'sway', axis: 'x' \}/,
    ],
    'motion-loop-paused': [
      /data-motion-loop="spin"/,
      /looping=\{\{ motion: 'spin', paused \}\}/,
      /\[udxLoop\]="\{ motion: 'spin', paused: paused\(\) \}"/,
      /loop: \{ motion: 'spin', paused: false \}/,
    ],
    'motion-loop-essential': [
      /data-motion-loop-essential="/,
      /looping=\{\{ motion: 'run-bar', essential: REASON \}\}/,
      /\[udxLoop\]="\{ motion: 'run-bar', essential: reason \}"/,
      /loop: \{ motion: 'run-bar', essential: REASON \}/,
    ],
  };
  for (const [name, [html, react, angular, svelte]] of Object.entries(
    expected,
  )) {
    assert.match(read(FILES.html(name)), html, name);
    assert.match(read(FILES.react(name)), react, name);
    assert.match(read(FILES.angular(name)), angular, name);
    assert.match(read(FILES.svelte(name)), svelte, name);
    for (const framework of FOUR_READINGS) {
      assert.doesNotMatch(
        read(FILES[framework](name)),
        /verb:|data-motion="/,
        name,
      );
    }
  }
});

test('The four pages name their new examples, each in its own block, with the Angular and Svelte readings', () => {
  const pages = {
    _emphasis: ['motion-change', 'motion-change-replay'],
    _reveal: ['motion-in-view'],
    _scrub: ['motion-pointer'],
    _loop: ['motion-loop-paused', 'motion-loop-essential'],
  };
  for (const [page, examples] of Object.entries(pages)) {
    const source = read(`pages/motion/${page}.astro`);
    assert.doesNotMatch(source, /Arrives with step 5\/8\./, page);
    assert.doesNotMatch(source, /HTML and React for now/, page);
    for (const example of examples) {
      const block =
        source.match(
          new RegExp(`<MotionUsage name="${example}"[\\s\\S]*?</MotionUsage>`),
        )?.[0] ?? '';
      assert.notEqual(block, '', `${page} shows ${example}`);
      assert.match(
        block,
        /slot="angular"/,
        `${page}: ${example} has an Angular reading`,
      );
      assert.match(
        block,
        /slot="svelte"/,
        `${page}: ${example} has a Svelte reading`,
      );
    }
  }
  const scrub = read('pages/motion/_scrub.astro');
  assert.match(
    scrub,
    /data-code=\{scrollAngular\}/,
    '_scrub: the scroll trigger in Angular',
  );
  assert.match(
    scrub,
    /data-code=\{scrollSvelte\}/,
    '_scrub: the scroll trigger in Svelte',
  );
  assert.match(
    scrub,
    /data-code=\{pointerAngular\}/,
    '_scrub: the pointer trigger in Angular',
  );
  assert.match(
    scrub,
    /data-code=\{pointerSvelte\}/,
    '_scrub: the pointer trigger in Svelte',
  );
});
