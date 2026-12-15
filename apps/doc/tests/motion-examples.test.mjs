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
    html: /data-motion-presence="toast"/,
    react: /<Motion\b[^>]*$|presence="toast"/,
    angular: /udxPresence="toast"/,
    svelte: /motion\(\{ presence: 'toast' \}\)/,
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

test('Concepts and choosing examples: one trigger per example, in the four readings, with no verb, no kind and no old name', () => {
  const triggers = {
    'motion-principle': {
      html: /data-motion-presence="fade"/,
      react: /presence="fade"/,
      angular: /udxPresence="fade"/,
      svelte: /motion\(\{ presence: 'fade' \}\)/,
    },
    'motion-how-it-works-model': {
      html: /data-motion-presence="toast-in"/,
      react: /presence="toast-in"/,
      angular: /udxPresence="toast-in"/,
      svelte: /motion\(\{ presence: 'toast-in' \}\)/,
    },
    'motion-choosing-component': {
      html: /data-motion-press="dip"/,
      react: /press="dip"/,
      angular: /udxPress="dip"/,
      svelte: /motion\(\{ press: 'dip' \}\)/,
    },
  };
  for (const [name, patterns] of Object.entries(triggers)) {
    for (const framework of FOUR_READINGS) {
      const path = FILES[framework](name);
      assert.ok(existsSync(new URL(path, root)), `${path} is missing`);
      assert.match(
        read(path),
        patterns[framework],
        `${path} does not name its trigger`,
      );
      assert.doesNotMatch(
        read(path),
        /verb:|data-motion="|udxMotion="|motion\('/,
        `${path} still uses an old writing`,
      );
    }
  }
  // The replay from a control is a change of the watched value, not a verb.
  assert.match(
    read(FILES.react('motion-choosing-component')),
    /change=\{\{ motion: 'shake', watch: shares \}\}/,
  );
  assert.match(
    read(FILES.angular('motion-choosing-component')),
    /\[udxChangeWatch\]="shares\(\)"/,
  );
  assert.match(
    read(FILES.svelte('motion-choosing-component')),
    /change: \{ watch: shares \}/,
  );
  assert.match(
    read(FILES.html('motion-choosing-component')),
    /data-motion-change-watch="0"/,
  );
});

test('Fixture components: each part names its trigger, with the watched count of a change, and no old name', () => {
  const react = read(FILES.react('motion-fixture-components'));
  const angular = read(FILES.angular('motion-fixture-components'));
  const svelte = read(FILES.svelte('motion-fixture-components'));
  assert.match(react, /presence="rise"/);
  assert.match(react, /change=\{\{ motion: 'dip', watch: saves \}\}/);
  assert.match(react, /change=\{\{ motion: 'shake', watch: refusals \}\}/);
  assert.match(angular, /udxPresence="rise"/);
  assert.match(angular, /udxChange="dip"/);
  assert.match(angular, /\[udxChangeWatch\]="saves\(\)"/);
  assert.match(svelte, /change: \{ watch: saves \}/);
  for (const source of [react, angular, svelte]) {
    assert.doesNotMatch(
      source,
      /name="|udxMotion="|motion\('|state=|udxMotionState/,
    );
  }
});

test('Getting started, How it works, Choosing an API, Troubleshooting and Inspect: the pages hold no verb, no kind and no old name', () => {
  for (const page of [
    '_getting-started',
    '_how-it-works',
    '_choosing-an-api',
    '_troubleshooting',
    '_inspect',
  ]) {
    const source = read(`pages/motion/${page}.astro`);
    assert.doesNotMatch(
      source,
      /verb: '|\bverbs?\b|\bkinds?\b|data-motion="|udxMotion="|motion\('|getMotion\(/,
      page,
    );
  }
});

test('Loop: the equalizer beats every 800, 1100 and 1400 ms, from one definition, in every framework', () => {
  for (const file of Object.values(FILES)) {
    const path = file('motion-loop');
    const source = read(path);
    assertMeasure(path, source);
    assert.equal(
      source.match(/defineMotion\(name, \{/g)?.length,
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

test('Hover and press: one attribute per trigger in HTML, the hover and press props in React, the inputs in Angular, and the keys in Svelte', () => {
  const html = 'examples/html/motion-hover-press.html';
  const react = 'examples/react/motion-hover-press.tsx';
  const angular = 'examples/angular/motion-hover-press.ts';
  const svelte = 'examples/svelte/motion-hover-press.svelte';
  assert.match(read(html), /data-motion-hover="lift"/);
  assert.match(read(html), /data-motion-press="dip"/);
  assert.match(read(react), /\bhover="lift"/);
  assert.match(read(react), /\bpress="dip"/);
  assert.match(read(angular), /udxHover="lift"/);
  assert.match(read(angular), /udxPress="dip"/);
  assert.match(read(svelte), /motion\(\{ hover: 'lift', press: 'dip' \}\)/);
  assert.doesNotMatch(
    read(html) + read(react) + read(angular) + read(svelte),
    /verb:|data-motion="/,
  );
  const page = read('pages/motion/_hover-press.astro');
  assert.match(page, /MotionUsage name="motion-hover-press"/);
  assert.match(page, /MotionHoverPressAngular slot="angular"/);
  assert.match(page, /MotionHoverPressSvelte slot="svelte"/);
  assert.doesNotMatch(page, /Arrives with step 5\/8\./);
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
  assert.match(
    read('examples/angular/motion-focus.ts'),
    /\[udxFocus\]="\{ motion: 'lift', within: true \}"/,
  );
  assert.match(
    read('examples/svelte/motion-focus.svelte'),
    /motion\(\{ focus: \{ motion: 'lift', within: true \} \}\)/,
  );
  const holdHtml = read('examples/html/motion-hold-false.html');
  const holdReact = read('examples/react/motion-hold-false.tsx');
  assert.match(holdHtml, /data-motion-hover="wiggle"/);
  assert.match(holdHtml, /data-motion-hover-hold="false"/);
  assert.match(holdReact, /hover=\{\{ motion: 'wiggle', hold: false \}\}/);
  assert.match(
    read('examples/angular/motion-hold-false.ts'),
    /\[udxHover\]="\{ motion: 'wiggle', hold: false \}"/,
  );
  assert.match(
    read('examples/svelte/motion-hold-false.svelte'),
    /motion\(\{ hover: \{ motion: 'wiggle', hold: false \} \}\)/,
  );
  assert.doesNotMatch(holdHtml + holdReact, /verb:|data-motion="/);
  const page = read('pages/motion/_hover-press.astro');
  assert.match(page, /MotionUsage name="motion-focus"/);
  assert.match(page, /MotionUsage name="motion-hold-false"/);
});

test('App states: each state is named on the element, in the four readings, and the page reads its example', () => {
  const html = read('examples/html/motion-app-states.html');
  const react = read('examples/react/motion-app-states.tsx');
  const angular = read('examples/angular/motion-app-states.ts');
  const svelte = read('examples/svelte/motion-app-states.svelte');
  assert.match(html, /data-motion-state-open="half-turn"/);
  assert.match(html, /data-motion-state-busy="dim"/);
  assert.match(html, /data-motion-state="/);
  assert.match(react, /states=\{\{ open: 'half-turn', busy: 'dim' \}\}/);
  assert.match(react, /state=\{\[open && 'open', busy && 'busy'\]\}/);
  assert.match(angular, /\[udxMotionStates\]="states"/);
  assert.match(
    angular,
    /\[udxMotionState\]="\[open && 'open', busy && 'busy'\]"/,
  );
  assert.match(svelte, /states: \{ open: 'half-turn', busy: 'dim' \}/);
  assert.match(svelte, /state: \[open && 'open', busy && 'busy'\]/);
  const page = read('pages/motion/_app-states.astro');
  assert.match(page, /MotionUsage name="motion-app-states"/);
  assert.match(page, /MotionAppStatesAngular slot="angular"/);
  assert.match(page, /MotionAppStatesSvelte slot="svelte"/);
  assert.doesNotMatch(page, /Arrives with step 5\/8\./);
});

test('Two axes: the entry is a presence and the hover a state, in the four readings', () => {
  const readings = {
    html: [/data-motion-presence="enter-x"/, /data-motion-hover="lift-y"/],
    react: [/presence=\{\{ enter: 'enter-x' \}\}/, /\bhover="lift-y"/],
    angular: [/udxPresence="enter-x"/, /udxHover="lift-y"/],
    svelte: [/presence: 'enter-x'/, /hover: 'lift-y'/],
  };
  for (const [framework, patterns] of Object.entries(readings)) {
    const path = FILES[framework]('motion-two-axes');
    assert.ok(existsSync(new URL(path, root)), `${path} is missing`);
    for (const pattern of patterns) assert.match(read(path), pattern, path);
  }
  assert.match(
    read('pages/motion/_hover-press.astro'),
    /MotionUsage name="motion-two-axes"/,
  );
});

test('Hover, focus, press, App states: each example is in the four readings, and the pages hold no step 5/8 sentence', () => {
  for (const name of [
    'motion-hover-press',
    'motion-focus',
    'motion-hold-false',
    'motion-two-axes',
    'motion-app-states',
  ]) {
    for (const file of Object.values(FILES)) {
      const path = file(name);
      assert.ok(existsSync(new URL(path, root)), `${path} is missing`);
    }
  }
  for (const page of ['_hover-press', '_app-states']) {
    const source = read(`pages/motion/${page}.astro`);
    assert.doesNotMatch(source, /Arrives with step 5\/8\./, page);
    assert.doesNotMatch(source, /\(HTML and React for now\)/, page);
  }
});

test('Layout trigger, layout watch, shared element, stagger and split: each is in the four readings, and names its trigger in its own syntax', () => {
  const syntax = {
    'motion-layout-trigger': {
      html: /data-motion-layout[\s>]/,
      react: /<Motion\s+layout[\s/>]/,
      angular: /\budxLayout\b/,
      svelte: /motion\(\{ layout: true \}\)/,
    },
    'motion-layout-watch': {
      html: /data-motion-layout-watch=/,
      react: /layout=\{\{ watch: /,
      angular: /\[udxLayoutWatch\]=/,
      svelte: /layout: \{ watch: /,
    },
    'motion-shared-element': {
      html: /data-motion-shared="album"/,
      react: /shared="album"/,
      angular: /udxMotionShared="album"/,
      svelte: /shared: 'album'/,
    },
    'motion-stagger': {
      html: /data-motion-stagger="normal"/,
      react: /stagger="normal"/,
      angular: /udxMotionStagger="normal"/,
      svelte: /stagger: 'normal'/,
    },
    'motion-split': {
      html: /data-motion-split="words"/,
      react: /split="words"/,
      angular: /udxMotionSplit="words"/,
      svelte: /split: 'words'/,
    },
  };
  for (const [name, patterns] of Object.entries(syntax)) {
    for (const framework of ['html', 'react', 'angular', 'svelte']) {
      const path = FILES[framework](name);
      assert.ok(existsSync(new URL(path, root)), `${path} is missing`);
      assert.match(
        read(path),
        patterns[framework],
        `${path} names its trigger in its own syntax`,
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

test('The four pages show each new example in its four readings, and none holds the sentence', () => {
  const pascal = (name) =>
    name
      .split('-')
      .map((word) => word[0].toUpperCase() + word.slice(1))
      .join('');
  const pages = {
    '_layout.astro': ['motion-layout-trigger', 'motion-layout-watch'],
    '_shared-elements.astro': ['motion-shared-element'],
    '_lists.astro': ['motion-stagger'],
    '_text.astro': ['motion-split'],
  };
  for (const [page, examples] of Object.entries(pages)) {
    const source = read(`pages/motion/${page}`);
    assert.doesNotMatch(
      source,
      /Arrives with step 5\/8\./,
      `${page} holds the sentence`,
    );
    assert.doesNotMatch(
      source,
      /\(HTML and React for now\)/,
      `${page} still says HTML and React for now`,
    );
    for (const example of examples) {
      assert.match(
        source,
        new RegExp(`MotionUsage name="${example}"`),
        `${page} shows ${example}`,
      );
      assert.match(
        source,
        new RegExp(`${pascal(example)}Angular slot="angular"`),
        `${page}: ${example} in Angular`,
      );
      assert.match(
        source,
        new RegExp(`${pascal(example)}Svelte slot="svelte"`),
        `${page}: ${example} in Svelte`,
      );
    }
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
    'motion-loop-bar',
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
  for (const name of ['motion-change', 'motion-change-replay']) {
    for (const framework of FOUR_READINGS) {
      assert.doesNotMatch(
        read(FILES[framework](name)),
        /verb:|data-motion="/,
        `${framework}: ${name} still gives a verb`,
      );
    }
  }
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
      /looping=\{\{ motion: 'spin', paused: !loading \}\}/,
      /\[udxLoop\]="spin\(\)"/,
      /loop: \{ motion: 'spin', paused: false \}/,
    ],
    'motion-loop-bar': [
      /data-motion-loop="run-bar"/,
      /looping="run-bar"/,
      /udxLoop="run-bar"/,
      /motion\(\{ loop: 'run-bar' \}\)/,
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

test('In view, Pointer, Loop: the HTML readings keep their options as attributes', () => {
  assert.match(
    read(FILES.html('motion-in-view')),
    /data-motion-in-view-once="false"/,
  );
  assert.match(
    read(FILES.html('motion-pointer')),
    /data-motion-pointer-axis="x"/,
  );
  assert.match(
    read(FILES.html('motion-loop-paused')),
    /data-motion-loop-paused="true"/,
  );
});

test('Loop: the spinner of motion-loop-paused is hidden while nothing loads, in the four readings', () => {
  for (const framework of FOUR_READINGS) {
    assert.match(
      read(FILES[framework]('motion-loop-paused')),
      /hidden/,
      framework,
    );
  }
});

test('The four pages name their new examples, each in its own block, with the Angular and Svelte readings', () => {
  const pages = {
    _emphasis: ['motion-change', 'motion-change-replay'],
    _reveal: ['motion-in-view'],
    _scrub: ['motion-pointer'],
    _loop: ['motion-loop-paused', 'motion-loop-bar'],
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

test('Presence, How it works, Tokens, SVG: each example of the new model is in the four readings', () => {
  const examples = {
    'motion-presence-exit': {
      page: '_presence.astro',
      trigger: {
        html: /data-motion-presence-exit="fade-out"/,
        react: /presence=\{\{ exit: 'fade-out' \}\}/,
        angular: /\[udxPresence\]="\{ exit: 'fade-out' \}"/,
        svelte: /motion\(\{ presence: \{ exit: 'fade-out' \} \}\)/,
      },
    },
    'motion-complete-timing': {
      page: '_how-it-works.astro',
      trigger: {
        html: /data-motion-presence="card-enter"/,
        react: /presence="card-enter"/,
        angular: /udxPresence="card-enter"/,
        svelte: /presence: 'card-enter'/,
      },
    },
    'motion-complete-repeat': {
      page: '_how-it-works.astro',
      trigger: {
        html: /animateStyle\(card, 'pulse'/,
        react: /animateStyle\(card\.current, 'pulse'/,
        angular: /animateStyle\(this\.card\.nativeElement, 'pulse'/,
        svelte: /animateStyle\(card, 'pulse'/,
      },
    },
    'motion-complete-keyframes': {
      page: '_how-it-works.astro',
      trigger: {
        html: /data-motion-presence="settle"/,
        react: /presence="settle"/,
        angular: /udxPresence="settle"/,
        svelte: /presence: 'settle'/,
      },
    },
    'motion-spring-own': {
      page: '_tokens.astro',
      trigger: {
        html: /data-motion-presence="spring-in"/,
        react: /presence="spring-in"/,
        angular: /udxPresence="spring-in"/,
        svelte: /presence: 'spring-in'/,
      },
    },
    'motion-svg-trace': {
      page: '_svg.astro',
      trigger: {
        html: /data-motion-presence="trace"/,
        react: /presence="trace"/,
        angular: /udxPresence="trace"/,
        svelte: /presence: 'trace'/,
      },
    },
  };
  for (const [name, { page, trigger }] of Object.entries(examples)) {
    for (const framework of ['html', 'react', 'angular', 'svelte']) {
      const path = FILES[framework](name);
      assert.ok(existsSync(new URL(path, root)), `${path} is missing`);
      assert.match(
        read(path),
        trigger[framework],
        `${path} does not name its trigger in its own syntax`,
      );
    }
    assert.match(
      read(`pages/motion/${page}`),
      new RegExp(`MotionUsage name="${name}"`),
      `pages/motion/${page} shows ${name}`,
    );
  }
  for (const page of ['_presence', '_how-it-works', '_tokens', '_svg']) {
    const source = read(`pages/motion/${page}.astro`);
    assert.doesNotMatch(
      source,
      /Arrives with step 5\/8\./,
      `${page} still says the sentence`,
    );
    assert.doesNotMatch(
      source,
      /HTML and React for now/,
      `${page} still says "HTML and React for now"`,
    );
  }
});

test('Per breakpoint: the four readings name inView and the two utilities, and no verb', () => {
  const name = 'motion-scopes-breakpoints';
  const inView = {
    html: /data-motion-in-view="rise"/,
    react: /inView="rise"/,
    angular: /udxInView="rise"/,
    svelte: /motion\(\{ inView: 'rise' \}\)/,
  };
  for (const [framework, file] of Object.entries(FILES)) {
    const path = file(name);
    const source = read(path);
    assert.match(source, inView[framework], `${path} does not name inView`);
    assert.match(source, /md:motion-in-view-\[fade-on-view\]/, path);
    assert.match(source, /motion-in-view-none/, path);
    assert.doesNotMatch(source, /verb/, `${path} gives a motion a verb`);
    assert.match(source, /defineMotion\('fade-on-view'/, path);
  }
  const page = read('pages/motion/_per-breakpoint.astro');
  assert.doesNotMatch(page, /same kind/);
  assert.doesNotMatch(page, /motion-\[name\]/);
});

test('Loop band: each reading is one strip of logos looping from 0 to -50% as its own loop, its copy hidden and inert, and with no control', () => {
  const readings = Object.fromEntries(
    FOUR_READINGS.map((framework) => [
      framework,
      read(FILES[framework]('motion-loop-band')),
    ]),
  );
  for (const [framework, source] of Object.entries(readings)) {
    assert.match(
      source,
      /keyframes: \[\{ x: 0 \}, \{ x: '-50%' \}\]/,
      `${framework}: the band does not travel -50%`,
    );
    assert.doesNotMatch(
      source,
      /verb/,
      `${framework}: the band still gives a verb`,
    );
    assert.doesNotMatch(
      source,
      /pause|Pause|<button|udx-button|<Button/,
      `${framework}: the band has a control`,
    );
  }
  assert.match(
    readings.html,
    /data-motion-loop="logo-band"\s+class="flex w-max"/,
  );
  assert.match(readings.html, /aria-hidden="true"\s+inert/);
  assert.match(readings.react, /looping=\{\{\s*motion: \{/);
  assert.match(readings.react, /aria-hidden=\{copy \? 'true' : undefined\}/);
  assert.match(readings.angular, /\[udxLoop\]="\{\s*motion: \{/);
  assert.match(readings.angular, /\[attr\.inert\]="copy \? '' : null"/);
  assert.match(readings.svelte, /motion\(\{\s*loop: \{\s*motion: \{/);
  assert.match(readings.svelte, /inert=\{copy\}/);
  const loopPage = read('pages/motion/_loop.astro');
  assert.match(loopPage, /<MotionUsage name="motion-loop-band"/);
  assert.doesNotMatch(loopPage, /takes numbers/);
});

test('Presence, emphasis, reveal, lists and text: each example names its new trigger in the four readings', () => {
  const expectations = {
    'motion-presence': {
      html: [/data-motion-presence="rise"/],
      react: [/presence="rise"/],
      angular: [/udxPresence="rise"/],
      svelte: [/presence: 'rise'/],
    },
    'motion-presence-flag': {
      html: [/attach\(/],
      react: [/presence="rise"/, /present=\{open\}/],
      angular: [/udxPresence="rise"/],
      svelte: [/presence: 'rise'/],
    },
    'motion-presence-focus': {
      html: [/data-motion-presence="fade"/, /data-motion-restore-focus=/],
      react: [/presence=\{\{ enter: 'fade', restoreFocus/],
      angular: [/\[udxPresence\]="\{ enter: 'fade', restoreFocus/],
      svelte: [/presence: \{ enter: 'fade', restoreFocus/],
    },
    'motion-troubleshooting-presence-child': {
      html: [/data-motion-presence="fade"/],
      react: [/presence="fade"/],
      angular: [/<docs-panel[^>]*udxPresence="fade"/],
      svelte: [/presence: 'fade'/],
    },
    'motion-choosing-presence': {
      html: [/data-motion-presence="rise"/, /data-motion-presence="fade"/],
      react: [/presence="rise"/, /presence="fade"/],
      angular: [/udxPresence="rise"/, /udxPresence="fade"/],
      svelte: [/presence: 'rise'/, /presence: 'fade'/],
    },
    'motion-choosing-replay': {
      html: [/data-motion-press="dip"/, /data-motion-layout-watch=/],
      react: [/press="dip"/, /layout=\{\{ watch: wide \}\}/],
      angular: [/udxPress="dip"/, /\[udxLayoutWatch\]="wide\(\)"/],
      svelte: [/press: 'dip'/, /layout: \{ watch: wide \}/],
    },
    'motion-emphasis': {
      html: [/data-motion-change="like-pop"/, /data-motion-change-watch=/],
      react: [/change=\{\{ motion: 'like-pop', watch: likes \}\}/],
      angular: [/udxChange="like-pop"/, /\[udxChangeWatch\]="likes\(\)"/],
      svelte: [/change: 'like-pop'/, /change: \{ watch: likes \}/],
    },
    'motion-emphasis-shake': {
      html: [/data-motion-change="shake"/],
      react: [/change=\{\{ motion: 'shake', watch: refusals \}\}/],
      angular: [/udxChange="shake"/, /\[udxChangeWatch\]="refusals\(\)"/],
      svelte: [/change: 'shake'/, /change: \{ watch: refusals \}/],
    },
    'motion-reveal': {
      html: [/data-motion-in-view="rise"/],
      react: [/inView="rise"/],
      angular: [/udxInView="rise"/],
      svelte: [/inView: 'rise'/],
    },
    'motion-lists': {
      html: [
        /data-motion-presence="rise"/,
        /data-motion-layout/,
        /data-motion-stagger="normal"/,
      ],
      react: [/presence="rise"/, /\blayout\b/, /stagger="normal"/],
      angular: [
        /udxPresence="rise"/,
        /udxLayout\b/,
        /udxMotionStagger="normal"/,
      ],
      svelte: [/presence: 'rise'/, /layout: true/, /stagger: 'normal'/],
    },
    'motion-text': {
      html: [/data-motion-presence="headline"/, /data-motion-split="words"/],
      react: [
        /presence=\{\{ enter: 'headline', exit: 'none' \}\}/,
        /split="words"/,
      ],
      angular: [
        /\[udxPresence\]="\{ enter: 'headline', exit: 'none' \}"/,
        /udxMotionSplit="words"/,
      ],
      svelte: [
        /presence: \{ enter: 'headline', exit: 'none' \}/,
        /split: 'words'/,
      ],
    },
  };
  for (const [name, readings] of Object.entries(expectations)) {
    for (const framework of ['html', 'react', 'angular', 'svelte']) {
      const path = FILES[framework](name);
      assert.ok(existsSync(new URL(path, root)), path + ' is missing');
      for (const pattern of readings[framework])
        assert.match(
          read(path),
          pattern,
          path + ' does not name its new trigger',
        );
    }
  }
});
