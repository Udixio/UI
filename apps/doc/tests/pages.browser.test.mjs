// Run against a built site: MOTION_BROWSERS=chromium,firefox,webkit MOTION_DOC_URL=http://localhost:4322 node --test tests/pages.browser.test.mjs
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';
import ts from 'typescript';
import { motionUrl } from './motion-url.mjs';

const base = process.env.MOTION_DOC_URL ?? 'http://localhost:4322';
const browserTypes = { chromium, firefox, webkit };
const browsers = (process.env.MOTION_BROWSERS ?? 'chromium')
  .split(',')
  .map((name) => name.trim());

/** The motion documentation: every page loads, with no page error, and the families' live examples hydrate. */
const motionPages = [
  '/motion',
  motionUrl('getting-started'),
  motionUrl('how-it-works'),
  motionUrl('choosing-an-api'),
  motionUrl('presets'),
  motionUrl('presence'),
  motionUrl('lists'),
  motionUrl('emphasis'),
  motionUrl('hover-press'),
  motionUrl('app-states'),
  motionUrl('layout'),
  motionUrl('shared-elements'),
  motionUrl('gestures'),
  motionUrl('reveal'),
  motionUrl('scrub'),
  motionUrl('values'),
  motionUrl('sequences'),
  motionUrl('text'),
  motionUrl('svg'),
  motionUrl('loop'),
  motionUrl('tokens'),
  motionUrl('per-breakpoint'),
  motionUrl('inspect'),
  motionUrl('animate'),
  motionUrl('accessibility'),
  '/motion/loading-and-weight',
  '/motion/limits',
  '/motion/roadmap',
  '/motion/api',
  '/motion/glossary',
];

/** The pages that carry islands: the home page, the theme builder, and the overview and API pages of the components that failed. */
const islandPages = [
  '/',
  '/theme/builder/',
  ...[
    'tabs',
    'navigation-rail',
    'date-picker',
    'slider',
    'tooltip',
    'fab',
    'carousel',
  ].flatMap((name) => [
    `/components/${name}/overview/`,
    `/components/${name}/api/`,
  ]),
];

/**
 * The exports of the main entry of @udixio/motion, read from its source with the TypeScript compiler, independently of the
 * generated data of the API page: each must have its anchor on /motion/api.
 */
function motionMainExports() {
  const index = new URL(
    '../../../packages/motion/src/index.ts',
    import.meta.url,
  ).pathname;
  const program = ts.createProgram({
    rootNames: [index],
    options: {
      noEmit: true,
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      skipLibCheck: true,
    },
  });
  const checker = program.getTypeChecker();
  const moduleSymbol = checker.getSymbolAtLocation(
    program.getSourceFile(index),
  );
  return checker
    .getExportsOfModule(moduleSymbol)
    .map((symbol) => symbol.name)
    .sort();
}

/** Messages of a hydration mismatch, in the development build and the production one (minified error #418). */
const HYDRATION =
  /hydrat|did not match|didn't match|Minified React error #418|#418/;

/**
 * WebKit's error when a page creates a worker from a blob URL while it is being left: the theme provider creates its worker about
 * 100 ms after load (Vite's inline worker, `new Worker(blob:…)`), and when a test navigates in that window WebKit refuses the load
 * of the blob and reports it as an exception of the page it leaves, which Playwright names with a cut message (`ttp://…`); its stack
 * holds the whole one. The page is gone and no error event reaches it: it says nothing of the page under test. Only this message,
 * and only while a navigation of the main frame is under way, is left out.
 */
const WORKER_REFUSED_ON_LEAVE =
  /^Cannot load blob:https?:\/\/[^/]+\/[0-9a-f-]{36} due to access control checks\./;

/**
 * Records the errors of the page from its first script on: an uncaught exception, and a `reportError` call (which React
 * uses for a recoverable hydration error in production) both end up in `window.__udxErrors`.
 */
async function recordErrors(page) {
  await page.addInitScript(() => {
    window.__udxErrors = [];
    window.addEventListener('error', (event) =>
      window.__udxErrors.push(String(event.message ?? event.error)),
    );
  });
  const found = [];
  // Whether the main frame is on its way to another document: from the request of a navigation to the DOM of the next page.
  let leaving = false;
  page.on('request', (request) => {
    if (request.isNavigationRequest() && request.frame() === page.mainFrame())
      leaving = true;
  });
  page.on('domcontentloaded', () => {
    leaving = false;
  });
  page.on('pageerror', (error) => {
    if (leaving && WORKER_REFUSED_ON_LEAVE.test(error.stack ?? '')) return;
    found.push(error.message);
  });
  page.on('console', (message) => {
    if (message.type() === 'error' && HYDRATION.test(message.text()))
      found.push(message.text());
  });
  // Returns the errors of the page since the last call, and forgets them.
  return async () => {
    found.push(...(await page.evaluate(() => window.__udxErrors ?? [])));
    return found.splice(0, found.length);
  };
}

/**
 * Lets every visible island hydrate: the page is scrolled once so that the islands loaded on visibility are reached, then
 * the wait is for the islands that are laid out to lose their `ssr` marker, which Astro removes when an island has hydrated.
 * An island inside a hidden framework tab is not laid out, so it is not waited for: it hydrates when its tab is chosen.
 */
async function settle(page) {
  await page.evaluate(async () => {
    // About sixty steps whatever the height: WebKit allows 100 history.replaceState calls per 10 s, and Astro's router
    // makes one at the end of each scroll, so 500 px steps down the 180,000 px API reference would trip it.
    const step = Math.max(500, Math.ceil(document.body.scrollHeight / 60));
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 40));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll('astro-island[ssr]')].filter(
        (island) => island.getClientRects().length > 0,
      ).length === 0,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(300);
}

/** The first keyboard-focused element is drawn with a visible outline: its style is not none and its width is not zero. */
async function expectVisibleFocus(locator, label) {
  const focus = await locator.evaluate((element) => ({
    focusVisible: element.matches(':focus-visible'),
    style: getComputedStyle(element).outlineStyle,
    width: Number.parseFloat(getComputedStyle(element).outlineWidth),
  }));
  assert.equal(focus.focusVisible, true, `${label} is not focus-visible`);
  assert.notEqual(focus.style, 'none', `${label} has no outline when focused`);
  assert.ok(
    focus.width >= 2,
    `${label} outline is ${focus.width} px wide, expected at least 2 px`,
  );
}

for (const name of browsers) {
  if (!Object.hasOwn(browserTypes, name))
    throw new Error(`Unknown MOTION_BROWSERS entry: ${name}`);
  const browserType = browserTypes[name];

  test(`${name}: island pages hydrate without a page error or a hydration mismatch`, async () => {
    const browser = await browserType.launch();
    try {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 900 },
      });
      const page = await context.newPage();
      const errors = await recordErrors(page);
      const failures = [];
      for (const path of islandPages) {
        const response = await page.goto(base + path, { waitUntil: 'load' });
        assert.equal(response.status(), 200, path);
        await settle(page);
        const found = await errors();
        if (found.length > 0)
          failures.push(
            `${path}: ${[...new Set(found)].join(' | ').slice(0, 400)}`,
          );
      }
      assert.deepEqual(failures, []);
    } finally {
      await browser.close();
    }
  });

  for (const width of [1280, 375]) {
    test(`${name}: the carousel's Previous and Next buttons are reachable at ${width} px`, async () => {
      const browser = await browserType.launch();
      try {
        const page = await browser.newPage({
          viewport: { width, height: 900 },
        });
        await page.goto(base + '/components/carousel/overview/', {
          waitUntil: 'load',
        });
        await settle(page);
        const documentWidth = await page.evaluate(
          () => document.documentElement.scrollWidth,
        );
        assert.ok(
          documentWidth <= width,
          `the document is ${documentWidth} px wide at a ${width} px viewport`,
        );
        for (const label of ['Previous', 'Next']) {
          const button = page
            .getByRole('button', { name: label, exact: true })
            .first();
          const box = await button.boundingBox();
          assert.ok(box, `${label} has no box`);
          assert.ok(
            box.x >= 0 && box.x + box.width <= width,
            `${label} spans ${box.x}..${box.x + box.width} px, outside the ${width} px viewport`,
          );
        }
        await page
          .getByRole('button', { name: 'Next', exact: true })
          .first()
          .click();
        await page
          .getByRole('button', { name: 'Previous', exact: true })
          .first()
          .click();
      } finally {
        await browser.close();
      }
    });
  }

  test(`${name}: the text field and the tab of the home page draw a focus outline`, async () => {
    const browser = await browserType.launch();
    try {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 900 },
      });
      await page.goto(base + '/', { waitUntil: 'load' });
      await settle(page);
      // The scene of the components by family (src/components/home/KindScene.tsx).
      await page
        .getByRole('heading', { name: 'One for every job' })
        .evaluate((heading) =>
          heading.scrollIntoView({ block: 'center', behavior: 'instant' }),
        );
      const dock = page.getByRole('group', { name: 'Families of components' });
      await dock.getByRole('button', { name: 'Write' }).click();
      // An outlined TextField: its focus indicator is the field's outline, 3 px of primary.
      const input = page.getByRole('textbox', { name: 'City', exact: true });
      await input.waitFor();
      await input.focus();
      // The outline's width and colour transition on the fast effects spring: read them once it has settled.
      // So do the colors of the page, which take a second to reach those of the scene.
      await page.waitForTimeout(1500);
      const outline = await input.evaluate((element) => {
        const field = getComputedStyle(element.closest('fieldset'));
        const primary = document.createElement('span');
        primary.className = 'text-primary';
        // Beside the field: the page has a theme of its own.
        element.closest('fieldset').parentElement.append(primary);
        const color = getComputedStyle(primary).color;
        primary.remove();
        return {
          width: Number.parseFloat(field.borderTopWidth),
          color: field.borderTopColor,
          primary: color,
        };
      });
      assert.ok(
        outline.width >= 2,
        `The text field outline is ${outline.width} px wide when focused, expected at least 2 px`,
      );
      assert.equal(
        outline.color,
        outline.primary,
        'The text field outline is not primary when focused',
      );
      // With the keyboard: the focus that follows a click is not shown.
      await dock.getByRole('button', { name: 'Get around' }).press('Enter');
      const tab = page.getByRole('tab', { name: 'Week', exact: true });
      await tab.waitFor();
      await tab.focus();
      await expectVisibleFocus(tab, 'The Week tab');
    } finally {
      await browser.close();
    }
  });

  test(`${name}: an html preference falls back to React on a component page, and the preference is kept`, async () => {
    const browser = await browserType.launch();
    try {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 900 },
      });
      await context.addInitScript(() =>
        window.localStorage.setItem(
          'udixio:docs:preferred-example-framework',
          'html',
        ),
      );
      const page = await context.newPage();
      await page.goto(base + '/components/switch/overview/', {
        waitUntil: 'load',
      });
      await settle(page);
      // A component page has no html example: each of its examples offers React, Angular and Svelte, with React selected.
      const selectors = await page
        .locator('[aria-label="Example framework"]')
        .evaluateAll((groups) =>
          groups.map((group) => ({
            tabs: [...group.querySelectorAll('[role="tab"]')].map((tab) =>
              tab.textContent.trim(),
            ),
            selected: [
              ...group.querySelectorAll('[role="tab"][aria-selected="true"]'),
            ].map((tab) => tab.textContent.trim()),
          })),
        );
      assert.ok(selectors.length > 0, 'the page has no example');
      for (const selector of selectors) {
        assert.deepEqual(selector.tabs, ['React', 'Angular', 'Svelte']);
        assert.deepEqual(selector.selected, ['React']);
      }
      assert.equal(
        await page.evaluate(() =>
          window.localStorage.getItem(
            'udixio:docs:preferred-example-framework',
          ),
        ),
        'html',
      );
    } finally {
      await browser.close();
    }
  });

  test(`${name}: every motion page loads without a page error`, async () => {
    const browser = await browserType.launch();
    try {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 900 },
      });
      const failures = [];
      // One tab per page: WebKit allows a tab 100 history.replaceState calls per 10 s, and Astro's router makes one on
      // each load, so thirty loads in one tab would trip the limit, which no visitor does.
      for (const path of motionPages) {
        const page = await context.newPage();
        const errors = await recordErrors(page);
        const response = await page.goto(base + path, { waitUntil: 'load' });
        assert.equal(response.status(), 200, path);
        await settle(page);
        const found = await errors();
        if (found.length > 0)
          failures.push(
            `${path}: ${[...new Set(found)].join(' | ').slice(0, 400)}`,
          );
        await page.close();
      }
      assert.deepEqual(failures, []);
    } finally {
      await browser.close();
    }
  });

  test(`${name}: the API reference renders an anchor per export of the main entry, without a page error`, async () => {
    const exports = motionMainExports();
    assert.ok(
      exports.length > 50,
      `the main entry exports only ${exports.length} names`,
    );
    const browser = await browserType.launch();
    try {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 900 },
      });
      const errors = await recordErrors(page);
      const response = await page.goto(base + '/motion/api', {
        waitUntil: 'load',
      });
      assert.equal(response.status(), 200);
      assert.equal(await page.locator('h1').first().textContent(), 'API');
      const ids = new Set(
        await page.evaluate(() =>
          [...document.querySelectorAll('[id]')].map((element) => element.id),
        ),
      );
      const missing = exports.filter((name) => !ids.has(`api-${name}`));
      assert.deepEqual(
        missing,
        [],
        'exports of @udixio/motion with no anchor on /motion/api',
      );
      // Review 6, M4: every entry is folded until opened, and the page is no longer a wall.
      const shape = await page.evaluate(() => ({
        entries: document.querySelectorAll('details[data-api-entry]').length,
        open: document.querySelectorAll('details[data-api-entry][open]').length,
        height: document.documentElement.scrollHeight,
      }));
      assert.ok(shape.entries > 250, `only ${shape.entries} entries`);
      assert.equal(shape.open, 0, 'an entry is open on load');
      // The page grows with the exports, so its budget is per entry: a folded entry is its summary, one to three lines;
      // the wall it replaced was 309 open entries over 180 000 px, about 580 px each.
      assert.ok(
        shape.height / shape.entries < 150,
        `the page is ${shape.height} px tall for ${shape.entries} entries`,
      );
      // Two tiers: the essentials first, then the advanced exports.
      assert.deepEqual(
        await page.locator('#api-entries h2').allTextContents(),
        ['Essentials', 'Advanced'],
      );
      assert.equal(
        await page.locator('#essentials ~ div #api-defineMotion').count(),
        1,
        'defineMotion is not an essential',
      );
      assert.equal(
        await page.locator('#advanced ~ div #api-setPresentByHidden').count(),
        1,
        'setPresentByHidden is not advanced',
      );
      // A link of the index opens its entry and lands on it.
      await page
        .locator('nav[aria-label="API index"] a[href="#api-defineMotion"]')
        .click();
      await page.waitForFunction(() => location.hash === '#api-defineMotion');
      assert.equal(
        await page
          .locator('#api-defineMotion')
          .evaluate((element) => element.open),
        true,
        'its link did not open #api-defineMotion',
      );
      const top = await page
        .locator('#api-defineMotion')
        .evaluate((element) => element.getBoundingClientRect().top);
      assert.ok(
        top >= -1 && top < 300,
        `#api-defineMotion is at ${top} px after its link`,
      );
      // The filter keeps the entries whose name or summary holds the words, says how many, and has an empty state.
      const filter = page.getByLabel('Filter the reference');
      await filter.fill('stagger');
      await page.waitForFunction(() =>
        document
          .querySelector('[role="status"]')
          ?.textContent?.includes(' of '),
      );
      const shown = await page.evaluate(() =>
        [
          ...document.querySelectorAll('details[data-api-entry]:not([hidden])'),
        ].map((entry) => entry.id),
      );
      assert.ok(
        shown.includes('api-staggerDelay') &&
          !shown.includes('api-defineMotion'),
        `the filter shows ${shown.join(', ')}`,
      );
      assert.match(
        await page.locator('[role="status"]').textContent(),
        new RegExp(`^${shown.length} of ${shape.entries} entries$`),
      );
      await filter.fill('zzzq');
      await page.getByText('Nothing matches “zzzq”').waitFor();
      // An anchor to an entry the filter hides clears the filter and opens the entry.
      await page.evaluate(() => {
        location.hash = '#api-setPresentByHidden';
      });
      await page.waitForFunction(
        () => document.getElementById('api-setPresentByHidden')?.open === true,
      );
      // The filter clears on the render after the entry opens.
      await page.waitForFunction(
        () =>
          document.querySelector(
            'input[aria-label="Filter the reference"], [aria-label="Filter the reference"] input',
          )?.value === '' ||
          [...document.querySelectorAll('input')].some(
            (input) =>
              input.labels?.[0]?.textContent?.includes(
                'Filter the reference',
              ) && input.value === '',
          ),
        null,
        { timeout: 5000 },
      );
      assert.equal(await filter.inputValue(), '');
      const hidden = await page.evaluate(
        () =>
          document.querySelectorAll('details[data-api-entry][hidden]').length,
      );
      assert.equal(hidden, 0, 'the filter was not cleared');
      // Once the filter's render has settled (Safari has no scroll anchoring: the page scrolls to the entry again).
      await page
        .waitForFunction(
          () => {
            const top = document
              .getElementById('api-setPresentByHidden')
              .getBoundingClientRect().top;
            return top >= -1 && top < 300;
          },
          null,
          { timeout: 3000 },
        )
        .catch(() => {});
      const anchored = await page
        .locator('#api-setPresentByHidden')
        .evaluate((element) => element.getBoundingClientRect().top);
      assert.ok(
        anchored >= -1 && anchored < 300,
        `#api-setPresentByHidden is at ${anchored} px after its anchor`,
      );
      const documentWidth = await page.evaluate(
        () => document.documentElement.scrollWidth,
      );
      assert.ok(
        documentWidth <= 1280,
        `the document is ${documentWidth} px wide`,
      );
      assert.deepEqual(await errors(), []);
    } finally {
      await browser.close();
    }
  });

  test(`${name}: the API reference at 375 px wraps its signatures and puts the chosen framework first`, async () => {
    const browser = await browserType.launch();
    try {
      const context = await browser.newContext({
        viewport: { width: 375, height: 800 },
      });
      await context.addInitScript(() =>
        localStorage.setItem(
          'udixio:docs:preferred-example-framework',
          'svelte',
        ),
      );
      const page = await context.newPage();
      const errors = await recordErrors(page);
      await page.goto(base + '/motion/api#api-staggerDelay', {
        waitUntil: 'load',
      });
      await page.waitForFunction(
        () => document.getElementById('api-staggerDelay')?.open === true,
      );
      // "Written for" Svelte: its blocks come first, then the core, in each tier and in the index.
      const orders = await page.evaluate(() =>
        [...document.querySelectorAll('[data-api-order]')].map(
          (container) => container.firstElementChild?.dataset.apiFramework,
        ),
      );
      assert.deepEqual(orders, ['svelte', 'svelte', 'svelte', 'svelte']);
      await page.getByRole('button', { name: 'Open all' }).click();
      const overflow = await page.evaluate(() => ({
        page: document.documentElement.scrollWidth,
        pre: [...document.querySelectorAll('#api-entries pre')].filter(
          (pre) => pre.scrollWidth > pre.clientWidth + 1,
        ).length,
      }));
      assert.ok(
        overflow.page <= 375,
        `the document is ${overflow.page} px wide`,
      );
      assert.equal(
        overflow.pre,
        0,
        'a signature or an example scrolls sideways',
      );
      assert.deepEqual(await errors(), []);
    } finally {
      await browser.close();
    }
  });

  test(`${name}: each framework's reading hydrates its one preview island, with its Save button`, async () => {
    const browser = await browserType.launch();
    try {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 900 },
      });
      const errors = await recordErrors(page);
      // The HTML reading has no island: its preview is markup. Each other reading hydrates its preview once it is in view. The
      // page holds other examples (An exit only): the toast's block is read by its name.
      for (const framework of ['react', 'angular', 'svelte']) {
        await page.goto(base + motionUrl('presence', framework), {
          waitUntil: 'load',
        });
        const panel = `.motion-usage[data-example="motion-presence"] [data-example-panel][data-framework="${framework}"][data-view="preview"]`;
        // The preview beside its code is as tall as the code, its example at the top: bring the top into view.
        await page
          .locator(panel)
          .evaluate((element) => element.scrollIntoView({ block: 'start' }));
        await page.waitForFunction(
          (selector) => {
            const island = document.querySelector(`${selector} astro-island`);
            return island !== null && !island.hasAttribute('ssr');
          },
          panel,
          { timeout: 30000 },
        );
        await page
          .locator(panel)
          .getByRole('button', { name: 'Save to library', exact: true })
          .waitFor();
        // The page has done loading before the next reading replaces it. On the dev server the theme's worker loads its
        // modules one by one, and WebKit reports a worker module load cut short by the navigation as "Importing a module
        // script failed.": an error of the page being left, not of the page read.
        await page.waitForLoadState('networkidle');
      }
      assert.deepEqual(await errors(), []);
    } finally {
      await browser.close();
    }
  });

  /** A button that shows an element and one that hides it: the element's entry and its exit play, in the four readings. */
  async function entersAndLeaves(page, panel, { show, hide, element }) {
    // In the HTML reading the element is in the markup from the start, and the page connects the runtime once its
    // examples have run: until the runtime has bound the element (data-motion-phase), a click would show it with no entry.
    if ((await element.count()) > 0) {
      await page.waitForFunction(
        (node) => node.hasAttribute('data-motion-phase'),
        await element.elementHandle(),
        { timeout: 10000 },
      );
    }
    await page
      .locator(panel)
      .getByRole('button', { name: show, exact: true })
      .click();
    await element.waitFor({ state: 'visible', timeout: 5000 });
    const handle = await element.elementHandle();
    await page.waitForFunction(
      (node) =>
        node
          .getAnimations()
          .some((animation) => animation.playState === 'running'),
      handle,
      { timeout: 5000 },
    );
    await page.waitForFunction(
      (node) =>
        node
          .getAnimations()
          .every((animation) => animation.playState !== 'running'),
      handle,
      { timeout: 10000 },
    );
    await page
      .locator(panel)
      .getByRole('button', { name: hide, exact: true })
      .click();
    await element.waitFor({ state: 'hidden', timeout: 10000 });
  }

  test(`${name}: the preview of motion-presence-exit fades its note out when it is hidden, in the four readings`, async () => {
    const browser = await browserType.launch();
    try {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 900 },
      });
      const errors = await recordErrors(page);
      for (const framework of ['html', 'react', 'angular', 'svelte']) {
        await page.goto(base + motionUrl('presence', framework), {
          waitUntil: 'load',
        });
        const panel = await previewOf(page, 'motion-presence-exit', framework);
        const note = page.locator(panel).getByText('Note', { exact: true });
        await page
          .locator(panel)
          .getByRole('button', { name: 'Show the note', exact: true })
          .click();
        await note.waitFor({ state: 'visible', timeout: 5000 });
        const handle = await note.elementHandle();
        await page
          .locator(panel)
          .getByRole('button', { name: 'Hide the note', exact: true })
          .click();
        // The exit plays on the note while it is still shown, then the note is hidden or gone.
        await page.waitForFunction(
          (node) =>
            node
              .getAnimations()
              .some((animation) => animation.playState === 'running'),
          handle,
          { timeout: 5000 },
        );
        await note.waitFor({ state: 'hidden', timeout: 10000 });
      }
      assert.deepEqual(await errors(), []);
    } finally {
      await browser.close();
    }
  });

  test(`${name}: the preview of motion-complete-timing plays its card's entry and its exit, in the four readings`, async () => {
    const browser = await browserType.launch();
    try {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 900 },
      });
      const errors = await recordErrors(page);
      for (const framework of ['html', 'react', 'angular', 'svelte']) {
        await page.goto(base + motionUrl('how-it-works', framework), {
          waitUntil: 'load',
        });
        const panel = await previewOf(
          page,
          'motion-complete-timing',
          framework,
        );
        await entersAndLeaves(page, panel, {
          show: 'Show the card',
          hide: 'Hide the card',
          element: page.locator(panel).getByText('Card', { exact: true }),
        });
      }
      assert.deepEqual(await errors(), []);
    } finally {
      await browser.close();
    }
  });

  test(`${name}: the preview of motion-complete-keyframes plays its card's entry and its exit, in the four readings`, async () => {
    const browser = await browserType.launch();
    try {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 900 },
      });
      const errors = await recordErrors(page);
      for (const framework of ['html', 'react', 'angular', 'svelte']) {
        await page.goto(base + motionUrl('how-it-works', framework), {
          waitUntil: 'load',
        });
        const panel = await previewOf(
          page,
          'motion-complete-keyframes',
          framework,
        );
        await entersAndLeaves(page, panel, {
          show: 'Show the card',
          hide: 'Hide the card',
          element: page.locator(panel).getByText('Card', { exact: true }),
        });
      }
      assert.deepEqual(await errors(), []);
    } finally {
      await browser.close();
    }
  });

  test(`${name}: the preview of motion-complete-repeat pulses its card three times and gives it back its scale, in the four readings`, async () => {
    const browser = await browserType.launch();
    try {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 900 },
      });
      const errors = await recordErrors(page);
      for (const framework of ['html', 'react', 'angular', 'svelte']) {
        await page.goto(base + motionUrl('how-it-works', framework), {
          waitUntil: 'load',
        });
        const panel = await previewOf(
          page,
          'motion-complete-repeat',
          framework,
        );
        const card = page.locator(panel).getByText('Card', { exact: true });
        await page
          .locator(panel)
          .getByRole('button', { name: 'Pulse', exact: true })
          .click();
        const handle = await card.elementHandle();
        await page.waitForFunction(
          (node) =>
            node
              .getAnimations()
              .some((animation) => animation.playState === 'running'),
          handle,
          { timeout: 5000 },
        );
        await page.waitForFunction(
          (node) =>
            node
              .getAnimations()
              .every((animation) => animation.playState !== 'running'),
          handle,
          { timeout: 10000 },
        );
        // atEnd 'release': the card's scale is its stylesheet's again, not the last keyframe's.
        assert.equal(
          await handle.evaluate((node) => getComputedStyle(node).scale),
          'none',
        );
      }
      assert.deepEqual(await errors(), []);
    } finally {
      await browser.close();
    }
  });

  test(`${name}: the preview of motion-spring-own plays its card's entry and its exit, in the four readings`, async () => {
    const browser = await browserType.launch();
    try {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 900 },
      });
      const errors = await recordErrors(page);
      for (const framework of ['html', 'react', 'angular', 'svelte']) {
        await page.goto(base + motionUrl('tokens', framework), {
          waitUntil: 'load',
        });
        const panel = await previewOf(page, 'motion-spring-own', framework);
        await entersAndLeaves(page, panel, {
          show: 'Show the card',
          hide: 'Hide the card',
          element: page.locator(panel).getByText('Card', { exact: true }),
        });
      }
      assert.deepEqual(await errors(), []);
    } finally {
      await browser.close();
    }
  });

  test(`${name}: the preview of motion-svg-trace draws its route in and takes it out, in the four readings`, async () => {
    const browser = await browserType.launch();
    try {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 900 },
      });
      const errors = await recordErrors(page);
      for (const framework of ['html', 'react', 'angular', 'svelte']) {
        await page.goto(base + motionUrl('svg', framework), {
          waitUntil: 'load',
        });
        const panel = await previewOf(page, 'motion-svg-trace', framework);
        const route = page.locator(panel).locator('svg path');
        await entersAndLeaves(page, panel, {
          show: 'Draw the route',
          hide: 'Hide the route',
          element: route,
        });
      }
      assert.deepEqual(await errors(), []);
    } finally {
      await browser.close();
    }
  });

  /** The preview of one example in one reading: its island, when the reading has one, is hydrated once it is in view. */
  async function previewOf(page, example, framework) {
    const panel = `.motion-usage[data-example="${example}"] [data-example-panel][data-framework="${framework}"][data-view="preview"]`;
    await page
      .locator(panel)
      .evaluate((element) => element.scrollIntoView({ block: 'start' }));
    if (framework !== 'html') {
      await page.waitForFunction(
        (selector) => {
          const island = document.querySelector(`${selector} astro-island`);
          return island !== null && !island.hasAttribute('ssr');
        },
        panel,
        { timeout: 30000 },
      );
    }
    return panel;
  }

  test(`${name}: the preview of motion-focus plays on Tab, in the four readings`, async () => {
    const browser = await browserType.launch();
    try {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 900 },
      });
      const errors = await recordErrors(page);
      for (const framework of ['react', 'html', 'angular', 'svelte']) {
        await page.goto(base + motionUrl('hover-press', framework), {
          waitUntil: 'load',
        });
        const panel = await previewOf(page, 'motion-focus', framework);
        const card = page.locator(`${panel} [role="group"]`);
        // A real keyboard move: Shift+Tab to the element before the first button, then Tab into the card.
        await card.getByRole('button').first().focus();
        await page.keyboard.press('Shift+Tab');
        await page.keyboard.press('Tab');
        await page.waitForFunction(
          (element) => getComputedStyle(element).scale !== 'none',
          await card.elementHandle(),
          { timeout: 15000 },
        );
      }
      assert.deepEqual(await errors(), []);
    } finally {
      await browser.close();
    }
  });

  test(`${name}: the preview of motion-hold-false plays on hover, and gives back while the pointer stays, in the four readings`, async () => {
    const browser = await browserType.launch();
    try {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 900 },
      });
      const errors = await recordErrors(page);
      for (const framework of ['react', 'html', 'angular', 'svelte']) {
        await page.goto(base + motionUrl('hover-press', framework), {
          waitUntil: 'load',
        });
        const panel = await previewOf(page, 'motion-hold-false', framework);
        const card = page.locator(`${panel} article`);
        const handle = await card.elementHandle();
        // The island may move the card as it hydrates: the pointer goes to it once the layout has settled.
        await card.scrollIntoViewIfNeeded();
        await page.waitForTimeout(300);
        // Sampled every frame from the page, so that a play shorter than a poll is still seen.
        await handle.evaluate((element) => {
          window.__played = false;
          window.__stopSampling = false;
          const sample = () => {
            if (element.getAnimations().length > 0) window.__played = true;
            if (!window.__stopSampling) requestAnimationFrame(sample);
          };
          sample();
        });
        await card.hover();
        await page.waitForFunction(() => window.__played === true, null, {
          timeout: 5000,
        });
        // With hold: false the play ends and nothing is held, though the pointer is still over the card.
        await page.waitForFunction(
          (element) =>
            element.getAnimations().length === 0 && element.matches(':hover'),
          handle,
          { timeout: 5000 },
        );
        // The pointer leaves the card before the next reading. Left in place, it would be over the next page's card at the
        // same spot: Firefox marks that card :hover, which the hover trigger reads when it binds, but sends it neither a
        // pointerenter nor a pointerleave, so the next hover would find the state already on.
        await page.mouse.move(0, 0);
        await handle.evaluate(() => {
          window.__stopSampling = true;
        });
      }
      assert.deepEqual(await errors(), []);
    } finally {
      await browser.close();
    }
  });

  test(`${name}: the preview of motion-app-states turns its card on its switch, in the four readings`, async () => {
    const browser = await browserType.launch();
    try {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 900 },
      });
      const errors = await recordErrors(page);
      for (const framework of ['react', 'html', 'angular', 'svelte']) {
        await page.goto(base + motionUrl('app-states', framework), {
          waitUntil: 'load',
        });
        const panel = await previewOf(page, 'motion-app-states', framework);
        const card = page.locator(`${panel} figure`);
        const handle = await card.elementHandle();
        const open = page
          .locator(panel)
          .getByRole('switch', { name: 'Open', exact: true });
        await open.click();
        await page.waitForFunction(
          (element) => getComputedStyle(element).rotate !== 'none',
          handle,
          { timeout: 15000 },
        );
        await open.click();
        await page.waitForFunction(
          (element) => getComputedStyle(element).rotate === 'none',
          handle,
          { timeout: 15000 },
        );
      }
      assert.deepEqual(await errors(), []);
    } finally {
      await browser.close();
    }
  });

  test(`${name}: the preview of motion-hover-press lifts the card on hover, dips it on press and gives back, in the four readings`, async () => {
    const browser = await browserType.launch();
    try {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 900 },
      });
      const errors = await recordErrors(page);
      for (const framework of ['react', 'html', 'angular', 'svelte']) {
        await page.goto(base + motionUrl('hover-press', framework), {
          waitUntil: 'load',
        });
        const panel = await previewOf(page, 'motion-hover-press', framework);
        const card = page.locator(`${panel} article`);
        const handle = await card.elementHandle();
        await card.scrollIntoViewIfNeeded();
        await page.waitForTimeout(300);
        await card.hover();
        await page.waitForFunction(
          (element) => getComputedStyle(element).scale !== 'none',
          handle,
          { timeout: 15000 },
        );
        // The press plays its dip over the hover: sampled every frame, so that a short play is still seen.
        await handle.evaluate((element) => {
          window.__pressed = false;
          window.__stopSampling = false;
          const sample = () => {
            if (element.getAnimations().length > 0) window.__pressed = true;
            if (!window.__stopSampling) requestAnimationFrame(sample);
          };
          sample();
        });
        await page.mouse.down();
        await page.waitForFunction(() => window.__pressed === true, null, {
          timeout: 5000,
        });
        await page.mouse.up();
        await handle.evaluate((element) => {
          window.__stopSampling = true;
        });
        // The pointer leaves the card: the hover ends and the card gives back its scale.
        await page.mouse.move(0, 0);
        await page.waitForFunction(
          (element) => getComputedStyle(element).scale === 'none',
          handle,
          { timeout: 15000 },
        );
      }
      assert.deepEqual(await errors(), []);
    } finally {
      await browser.close();
    }
  });

  test(`${name}: the preview of motion-two-axes enters the card on x and lifts it on y on hover, in the four readings`, async () => {
    const browser = await browserType.launch();
    try {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 900 },
      });
      const errors = await recordErrors(page);
      for (const framework of ['react', 'html', 'angular', 'svelte']) {
        await page.goto(base + motionUrl('hover-press', framework), {
          waitUntil: 'load',
        });
        const panel = await previewOf(page, 'motion-two-axes', framework);
        await page
          .locator(panel)
          .getByRole('button', { name: 'Show the card', exact: true })
          .click();
        const card = page.locator(`${panel} article`);
        await card.waitFor({ state: 'visible' });
        const handle = await card.elementHandle();
        // The entry ends on x: the card is at rest on x, and the hover lifts it on y.
        await card.hover();
        await page.waitForFunction(
          (element) => getComputedStyle(element).translate.includes('-6px'),
          handle,
          { timeout: 15000 },
        );
        await page.mouse.move(0, 0);
        await page.waitForFunction(
          (element) => !getComputedStyle(element).translate.includes('-6px'),
          handle,
          { timeout: 15000 },
        );
      }
      assert.deepEqual(await errors(), []);
    } finally {
      await browser.close();
    }
  });

  test(`${name}: the preview of motion-layout-trigger moves the card below when the card above opens, in the four readings`, async () => {
    const browser = await browserType.launch();
    try {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 900 },
      });
      const errors = await recordErrors(page);
      for (const framework of ['react', 'html', 'angular', 'svelte']) {
        await page.goto(base + motionUrl('layout', framework), {
          waitUntil: 'load',
        });
        const panel = await previewOf(page, 'motion-layout-trigger', framework);
        // A reader clicks once the page has settled and its scripts have loaded.
        await page.waitForLoadState('networkidle');
        const bottom = await page
          .locator(`${panel} [data-card="bottom"]`)
          .elementHandle();
        const before = await bottom.evaluate(
          (element) => element.getBoundingClientRect().top,
        );
        await page
          .locator(panel)
          .getByRole('button', { name: 'Expand', exact: true })
          .click();
        // The card below has no change of its own: it flies from its old place when the card above grows.
        await page.waitForFunction(
          (element) => element.getAnimations().length > 0,
          bottom,
          { timeout: 5000 },
        );
        await page.waitForFunction(
          (element) => element.getAnimations().length === 0,
          bottom,
          { timeout: 5000 },
        );
        const after = await bottom.evaluate(
          (element) => element.getBoundingClientRect().top,
        );
        assert.ok(
          after > before,
          `the card below moved from ${before} to ${after}`,
        );
      }
      assert.deepEqual(await errors(), []);
    } finally {
      await browser.close();
    }
  });

  test(`${name}: the preview of motion-layout-watch flies the card when its width changes, in the four readings`, async () => {
    const browser = await browserType.launch();
    try {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 900 },
      });
      const errors = await recordErrors(page);
      for (const framework of ['react', 'html', 'angular', 'svelte']) {
        await page.goto(base + motionUrl('layout', framework), {
          waitUntil: 'load',
        });
        const panel = await previewOf(page, 'motion-layout-watch', framework);
        // A reader clicks once the page has settled and its scripts have loaded.
        await page.waitForLoadState('networkidle');
        const card = await page
          .locator(`${panel} [data-card="watched"]`)
          .elementHandle();
        const before = await card.evaluate(
          (element) => element.getBoundingClientRect().width,
        );
        await page
          .locator(panel)
          .getByRole('button', { name: 'Widen', exact: true })
          .click();
        // The width is an inline style: the layout only sees it because watch names it.
        await page.waitForFunction(
          (element) => element.getAnimations().length > 0,
          card,
          { timeout: 5000 },
        );
        await page.waitForFunction(
          (element) => element.getAnimations().length === 0,
          card,
          { timeout: 5000 },
        );
        const after = await card.evaluate(
          (element) => element.getBoundingClientRect().width,
        );
        assert.ok(after > before, `the card grew from ${before} to ${after}`);
      }
      assert.deepEqual(await errors(), []);
    } finally {
      await browser.close();
    }
  });

  test(`${name}: the preview of motion-shared-element morphs the cover into its player, and back, even while it opens, in the four readings`, async () => {
    const browser = await browserType.launch();
    try {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 900 },
      });
      const errors = await recordErrors(page);
      for (const framework of ['react', 'html', 'angular', 'svelte']) {
        await page.goto(base + motionUrl('shared-elements', framework), {
          waitUntil: 'load',
        });
        const panel = await previewOf(page, 'motion-shared-element', framework);
        const player = `${panel} [data-player]`;
        const cover = `${panel} button[aria-label="Open the player"]`;
        // A reader clicks once the page has settled and its scripts have loaded.
        await page.waitForLoadState('networkidle');

        /** Opens the player, and returns its box at the first frame of its morph. */
        const open = async () => {
          await page.locator(cover).click();
          return firstFrameOf(page, player);
        };
        const coverRest = await page
          .locator(cover)
          .evaluate((element) => element.getBoundingClientRect().width);

        // The player takes the cover's place, and its box starts from the cover's.
        const opening = await open();
        assert.ok(
          Math.abs(opening.width - coverRest) <= 2,
          `${framework}: the player starts ${opening.width} px wide, from the cover (${coverRest} px)`,
        );
        await settleMorph(page, player);
        const playerRest = await page
          .locator(player)
          .evaluate((element) => element.getBoundingClientRect().width);

        // Closed at rest, the cover starts from the player's place.
        await page
          .locator(panel)
          .getByRole('button', { name: 'Close', exact: true })
          .click();
        const closed = await firstFrameOf(page, cover);
        assert.ok(
          Math.abs(closed.width - playerRest) <= 2,
          `${framework}: the cover starts ${closed.width} px wide, from the player at rest (${playerRest} px)`,
        );
        await settleMorph(page, cover);

        // Opened again, and closed while the player still grows, once it has left the cover's box: the cover starts from
        // where the player is in flight, neither from the player's rest nor from its own. The keyboard closes it: a pointer
        // cannot aim at a button that moves under it. WebKit samples a running animation a little ahead of its current
        // time, so the place in flight is compared with the two rests rather than to the pixel.
        await open();
        await page.waitForFunction(
          ([selector, from]) => {
            const element = document.querySelector(selector);
            return (
              element.getAnimations().length > 0 &&
              element.getBoundingClientRect().width > from * 1.5
            );
          },
          [player, coverRest],
          { timeout: 5000 },
        );
        await page.locator(player).evaluate((element) => {
          const close = [...element.querySelectorAll('button')].find(
            (button) => button.textContent.trim() === 'Close',
          );
          close.addEventListener(
            'click',
            () => {
              window.__playerFlyingAtClose = element.getAnimations().length > 0;
            },
            { capture: true, once: true },
          );
        });
        await page
          .locator(panel)
          .getByRole('button', { name: 'Close', exact: true })
          .press('Enter');
        const closing = await firstFrameOf(page, cover);
        assert.ok(
          await page.evaluate(() => window.__playerFlyingAtClose),
          `${framework}: the reader closes while the player opens`,
        );
        assert.ok(
          closing.width > coverRest + 8 && closing.width < playerRest - 8,
          `${framework}: the cover starts ${closing.width} px wide, from the player in flight, between ${coverRest} and ${playerRest} px`,
        );
        await settleMorph(page, cover);
      }
      assert.deepEqual(await errors(), []);
    } finally {
      await browser.close();
    }
  });

  /** The box of an element at the first frame of its morph: its animations are taken back to their start, read, and played on. */
  async function firstFrameOf(page, selector) {
    await page.waitForFunction(
      (selector) =>
        document.querySelector(selector)?.getAnimations().length > 0,
      selector,
      { timeout: 5000 },
    );
    return page.locator(selector).evaluate((element) => {
      const animations = element.getAnimations();
      for (const animation of animations) {
        animation.pause();
        animation.currentTime = 0;
      }
      const { width, height } = element.getBoundingClientRect();
      for (const animation of animations) animation.play();
      return { width, height };
    });
  }

  /** Waits until an element's morph has ended. */
  async function settleMorph(page, selector) {
    await page.waitForFunction(
      (selector) =>
        document.querySelector(selector)?.getAnimations().length === 0,
      selector,
      { timeout: 5000 },
    );
  }

  test(`${name}: the preview of motion-stagger cascades its items in visual order, in and out, in the four readings`, async () => {
    const browser = await browserType.launch();
    try {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 900 },
      });
      const errors = await recordErrors(page);
      for (const framework of ['react', 'html', 'angular', 'svelte']) {
        await page.goto(base + motionUrl('lists', framework), {
          waitUntil: 'load',
        });
        const panel = await previewOf(page, 'motion-stagger', framework);
        await page
          .locator(panel)
          .getByRole('button', { name: 'Show all', exact: true })
          .click();
        // The five items start in one task: each plays from its own delay, the first one first.
        await page.waitForFunction(
          (selector) =>
            document.querySelectorAll(selector).length === 5 &&
            [...document.querySelectorAll(selector)].every(
              (element) => element.getAnimations().length > 0,
            ),
          `${panel} [data-item]`,
          { timeout: 5000 },
        );
        const delays = await page
          .locator(`${panel} [data-item]`)
          .evaluateAll((elements) =>
            elements.map(
              (element) => element.getAnimations()[0].effect.getTiming().delay,
            ),
          );
        for (let index = 1; index < delays.length; index += 1) {
          assert.ok(
            delays[index] > delays[index - 1],
            `item ${index + 1} starts at ${delays[index]} ms, after ${delays[index - 1]} ms`,
          );
        }
      }
      assert.deepEqual(await errors(), []);
    } finally {
      await browser.close();
    }
  });

  test(`${name}: the preview of motion-split plays the words in turn as the sentence enters the view, in the four readings`, async () => {
    const browser = await browserType.launch();
    try {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 900 },
      });
      const errors = await recordErrors(page);
      for (const framework of ['react', 'html', 'angular', 'svelte']) {
        await page.goto(base + motionUrl('text', framework), {
          waitUntil: 'load',
        });
        // A reader scrolls to the headline once the page has settled: its island is hydrated, and its trigger attached.
        await page.waitForFunction(
          (selector) => {
            const island = document.querySelector(`${selector} astro-island`);
            return island === null || !island.hasAttribute('ssr');
          },
          `.motion-usage[data-example="motion-split"] [data-example-panel][data-framework="${framework}"][data-view="preview"]`,
          { timeout: 30000 },
        );
        await page.waitForLoadState('networkidle');
        const panel = await previewOf(page, 'motion-split', framework);
        const headline = await page
          .locator(`${panel} [data-headline]`)
          .elementHandle();
        // The words play in turn: once several have started, read the delay of each.
        await page.waitForFunction(
          (element) => element.getAnimations({ subtree: true }).length > 3,
          headline,
          { timeout: 15000 },
        );
        const delays = await headline.evaluate((element) =>
          element
            .getAnimations({ subtree: true })
            .map((animation) => animation.effect.getTiming().delay),
        );
        assert.ok(
          new Set(delays).size > 1,
          `the words start at ${delays.join(', ')} ms: not in turn`,
        );
      }
      assert.deepEqual(await errors(), []);
    } finally {
      await browser.close();
    }
  });

  test(`${name}: the table of contents lists the page's sections, not the headings of its live examples, in the four readings`, async () => {
    const browser = await browserType.launch();
    try {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 900 },
      });
      const errors = await recordErrors(page);
      for (const framework of ['react', 'html', 'angular', 'svelte']) {
        await page.goto(base + motionUrl('text', framework), {
          waitUntil: 'load',
        });
        const toc = page.getByRole('navigation', {
          name: 'On this page',
          exact: true,
        });
        await toc.getByRole('link').first().waitFor({ timeout: 30000 });
        const links = await toc.getByRole('link').allTextContents();
        // The headline of motion-split is an h2 inside a preview: it is not a section of the page, and the table of
        // contents gives it no id, which would change the markup of an island before it hydrates.
        assert.ok(
          !links.some((text) => text.includes('Every word arrives')),
          `the table of contents lists a demo's headline: ${links.join(' | ')}`,
        );
        const ids = await page
          .locator('main [data-view="preview"] :is(h1, h2)')
          .evaluateAll((headings) => headings.map((heading) => heading.id));
        assert.ok(ids.length > 0, 'the page shows no preview headline');
        assert.deepEqual(
          ids.filter((id) => id !== ''),
          [],
        );
      }
      assert.deepEqual(await errors(), []);
    } finally {
      await browser.close();
    }
  });

  test(`${name}: the motion manifest is served as JSON and llms.txt points to it`, async () => {
    const browser = await browserType.launch();
    try {
      const page = await browser.newPage();
      const manifest = await page.request.get(base + '/motion-manifest.json');
      assert.equal(manifest.status(), 200);
      assert.match(manifest.headers()['content-type'], /application\/json/);
      const data = await manifest.json();
      assert.equal(data.version, 2);
      assert.ok(
        Object.hasOwn(data.presets, 'fade'),
        'the manifest lists the presets',
      );
      const llms = await page.request.get(base + '/llms.txt');
      assert.equal(llms.status(), 200);
      assert.match(await llms.text(), /\/motion-manifest\.json/);
    } finally {
      await browser.close();
    }
  });

  test(`${name}: llms.txt lists the get-started and theme pages before the motion pages, and each markdown link answers`, async () => {
    const browser = await browserType.launch();
    try {
      const page = await browser.newPage();
      const text = await (await page.request.get(base + '/llms.txt')).text();
      const headings = ['## Get started', '## Theme', '## Motion'].map(
        (heading) => text.indexOf(heading),
      );
      assert.ok(
        headings.every(
          (index, i) => index >= 0 && (i === 0 || index > headings[i - 1]),
        ),
        'the sections are Get started, Theme, Motion, in that order',
      );
      const section = (heading) =>
        text.slice(
          text.indexOf(heading) + heading.length,
          text.indexOf('\n## ', text.indexOf(heading) + heading.length),
        );
      const linksOf = (block) =>
        [...block.matchAll(/\]\((https:\/\/ui\.udixio\.fr\/[^)\s]+\.md)\)/g)]
          .map((match) => new URL(match[1]).pathname)
          .sort();
      // Every theme page on disk is listed, once, with its .md address (an index page collapses into its folder).
      const themeDir = fileURLToPath(
        new URL('../src/data/pages/theme/', import.meta.url),
      );
      const themePages = readdirSync(themeDir, { recursive: true })
        .filter((file) => file.endsWith('.mdx'))
        .map(
          (file) =>
            '/theme/' +
            file
              .replace(/\.mdx$/, '')
              .replace(/\\/g, '/')
              .replace(/\/index$/, '') +
            '.md',
        )
        .sort();
      assert.deepEqual(linksOf(section('## Theme')), themePages);
      const getStarted = linksOf(section('## Get started'));
      assert.deepEqual(getStarted, [
        '/get-started/angular.md',
        '/get-started/icons.md',
        '/get-started/languages.md',
        '/get-started/migration.md',
        '/get-started/react.md',
        '/get-started/svelte.md',
        '/get-started/troubleshooting.md',
        '/get-started/versioning.md',
      ]);
      for (const path of [...getStarted, ...themePages]) {
        const response = await page.request.get(base + path);
        assert.equal(response.status(), 200, path);
        assert.match(
          response.headers()['content-type'],
          /text\/markdown/,
          path,
        );
      }
    } finally {
      await browser.close();
    }
  });

  const FOUR_READINGS = ['react', 'angular', 'svelte', 'html'];

  test(`${name}: the preview of motion-change shakes the sentence on each refusal, in the four readings`, async () => {
    const browser = await browserType.launch();
    try {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 900 },
      });
      const errors = await recordErrors(page);
      for (const framework of FOUR_READINGS) {
        await page.goto(base + motionUrl('emphasis', framework), {
          waitUntil: 'load',
        });
        const panel = await previewOf(page, 'motion-change', framework);
        const sentence = page.locator(`${panel} p`).first();
        const handle = await sentence.elementHandle();
        await page
          .locator(panel)
          .getByRole('button', { name: 'Refuse', exact: true })
          .click();
        await page.waitForFunction(
          (element) => element.getAnimations().length > 0,
          handle,
          { timeout: 5000 },
        );
        await page.waitForFunction(
          (element) => element.getAnimations().length === 0,
          handle,
          { timeout: 5000 },
        );
        assert.equal((await sentence.textContent()).trim(), 'Refused 1 time');
      }
      assert.deepEqual(await errors(), []);
    } finally {
      await browser.close();
    }
  });

  test(`${name}: the preview of motion-change-replay plays the change again from its button, and the sentence stays, in the four readings`, async () => {
    const browser = await browserType.launch();
    try {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 900 },
      });
      const errors = await recordErrors(page);
      for (const framework of FOUR_READINGS) {
        await page.goto(base + motionUrl('emphasis', framework), {
          waitUntil: 'load',
        });
        const panel = await previewOf(page, 'motion-change-replay', framework);
        const sentence = page.locator(`${panel} p`).first();
        const handle = await sentence.elementHandle();
        await page
          .locator(panel)
          .getByRole('button', { name: 'Replay', exact: true })
          .click();
        await page.waitForFunction(
          (element) => element.getAnimations().length > 0,
          handle,
          { timeout: 5000 },
        );
        // A replay keeps its last frame: its animation is finished, not gone.
        await page.waitForFunction(
          (element) =>
            element
              .getAnimations()
              .every((animation) => animation.playState === 'finished'),
          handle,
          { timeout: 5000 },
        );
        assert.equal((await sentence.textContent()).trim(), 'Ready to send');
      }
      assert.deepEqual(await errors(), []);
    } finally {
      await browser.close();
    }
  });

  test(`${name}: the preview of motion-in-view rises a track once it scrolls into the list, and writes no inline style, in the four readings`, async () => {
    const browser = await browserType.launch();
    try {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 900 },
      });
      const errors = await recordErrors(page);
      for (const framework of FOUR_READINGS) {
        await page.goto(base + motionUrl('reveal', framework), {
          waitUntil: 'load',
        });
        const panel = await previewOf(page, 'motion-in-view', framework);
        const list = page.locator(`${panel} ol`);
        const last = page.locator(`${panel} li`).last();
        const handle = await last.elementHandle();
        // The last track is below the box: it waits in its first frame. The observer's first report comes a few frames after the
        // attach, so the hold is waited for; the track is clipped out of sight until then.
        await page.waitForFunction(
          (element) => getComputedStyle(element).opacity === '0',
          handle,
          { timeout: 5000 },
        );
        await list.evaluate((element) => {
          element.scrollTop = element.scrollHeight;
        });
        await page.waitForFunction(
          (element) => getComputedStyle(element).opacity === '1',
          handle,
          { timeout: 5000 },
        );
        assert.equal(
          await last.evaluate((element) => element.getAttribute('style') ?? ''),
          '',
        );
      }
      assert.deepEqual(await errors(), []);
    } finally {
      await browser.close();
    }
  });

  test(`${name}: the preview of motion-pointer turns the card with the place of the pointer, along x, in the four readings`, async () => {
    const browser = await browserType.launch();
    try {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 900 },
      });
      const errors = await recordErrors(page);
      for (const framework of FOUR_READINGS) {
        await page.goto(base + motionUrl('scrub', framework), {
          waitUntil: 'load',
        });
        const panel = await previewOf(page, 'motion-pointer', framework);
        const card = page
          .locator(panel)
          .getByText('Move the pointer across', { exact: true });
        const handle = await card.elementHandle();
        const box = await card.boundingBox();
        const middle = box.y + box.height / 2;
        // A first move may come before the pointer driver has bound: the element keeps its own style until its first
        // progress, so a move that lands before the bind is lost. The pointer moves again, a pixel to and fro inside the
        // left edge, until the card turns, within the same 5 s budget.
        let turned = false;
        for (let attempt = 0; attempt < 50 && !turned; attempt += 1) {
          await page.mouse.move(box.x + 4 + (attempt % 2), middle);
          turned = await page
            .waitForFunction(
              (element) => parseFloat(getComputedStyle(element).rotate) < -4,
              handle,
              { timeout: 100 },
            )
            .then(
              () => true,
              () => false,
            );
        }
        assert.ok(turned, 'the card turns with the pointer at the left edge');
        await page.mouse.move(box.x + box.width - 4, middle, { steps: 10 });
        await page.waitForFunction(
          (element) => parseFloat(getComputedStyle(element).rotate) > 4,
          handle,
          { timeout: 5000 },
        );
      }
      assert.deepEqual(await errors(), []);
    } finally {
      await browser.close();
    }
  });

  test(`${name}: the preview of motion-loop-paused shows and turns its spinner while Save runs, and hides it otherwise, in the four readings`, async () => {
    const browser = await browserType.launch();
    try {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 900 },
      });
      const errors = await recordErrors(page);
      for (const framework of FOUR_READINGS) {
        await page.goto(base + motionUrl('loop', framework), {
          waitUntil: 'load',
        });
        const panel = await previewOf(page, 'motion-loop-paused', framework);
        const spinner = page.locator(`${panel} .border-t-transparent`);
        const handle = await spinner.elementHandle();
        // Nothing is saving at first: the spinner is hidden, and holds still.
        assert.equal(
          await spinner.isVisible(),
          false,
          `${framework}: the idle spinner is hidden`,
        );
        await page.waitForFunction(
          (element) => {
            const animations = element.getAnimations();
            return (
              animations.length > 0 &&
              animations.every((animation) => animation.playState === 'paused')
            );
          },
          handle,
          { timeout: 5000 },
        );
        await page
          .locator(panel)
          .getByRole('button', { name: 'Save', exact: true })
          .click();
        await page.waitForFunction(
          (element) =>
            element
              .getAnimations()
              .some((animation) => animation.playState === 'running'),
          handle,
          { timeout: 5000 },
        );
        assert.equal(
          await spinner.isVisible(),
          true,
          `${framework}: the spinner shows while Save runs`,
        );
        // The save ends after two seconds: the spinner is hidden and holds still again.
        await page.waitForFunction(
          (element) =>
            element
              .getAnimations()
              .every((animation) => animation.playState === 'paused'),
          handle,
          { timeout: 6000 },
        );
        assert.equal(
          await spinner.isVisible(),
          false,
          `${framework}: the spinner is hidden again`,
        );
      }
      assert.deepEqual(await errors(), []);
    } finally {
      await browser.close();
    }
  });

  test(`${name}: the preview of motion-loop-bar runs its bar for ever, with no control to pause it, in the four readings`, async () => {
    const browser = await browserType.launch();
    try {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 900 },
      });
      const errors = await recordErrors(page);
      for (const framework of FOUR_READINGS) {
        await page.goto(base + motionUrl('loop', framework), {
          waitUntil: 'load',
        });
        const panel = await previewOf(page, 'motion-loop-bar', framework);
        const bar = page.locator(`${panel} .w-20`);
        const handle = await bar.elementHandle();
        await page.waitForFunction(
          (element) =>
            element
              .getAnimations()
              .some(
                (animation) =>
                  animation.playState === 'running' &&
                  animation.effect.getComputedTiming().endTime === Infinity,
              ),
          handle,
          { timeout: 5000 },
        );
        assert.equal(await page.locator(panel).getByRole('button').count(), 0);
      }
      assert.deepEqual(await errors(), []);
    } finally {
      await browser.close();
    }
  });

  /** The computed translate and opacity of an element at the middle of its play: the play is paused there and sought, then read. */
  async function atHalfOfPlay(page, selector) {
    await page.waitForFunction(
      (selector) =>
        document
          .querySelector(selector)
          ?.getAnimations()
          .some((animation) => animation.playState === 'running') === true,
      selector,
      { timeout: 5000 },
    );
    return page.locator(selector).evaluate((element) => {
      for (const animation of element.getAnimations()) {
        animation.pause();
        animation.currentTime =
          animation.effect.getComputedTiming().duration / 2;
      }
      const style = getComputedStyle(element);
      return { translate: style.translate, opacity: style.opacity };
    });
  }

  test(`${name}: per breakpoint, the second card fades from md up and rises below it, and the third card plays nothing`, async () => {
    const browser = await browserType.launch();
    try {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 900 },
      });
      const errors = await recordErrors(page);
      await page.goto(base + motionUrl('per-breakpoint'), {
        waitUntil: 'load',
      });
      const second = '[data-scopes-scene] > [data-motion-in-view]:nth-child(2)';
      const third = '[data-scopes-scene] > [data-motion-in-view]:nth-child(3)';
      // From md up the second card names fade-on-view: it fades, and does not translate.
      await page.locator(second).scrollIntoViewIfNeeded();
      const wide = await atHalfOfPlay(page, second);
      assert.equal(wide.translate, 'none');
      // The third card names none: it plays nothing and rests at its end state.
      const thirdState = await page.locator(third).evaluate((element) => ({
        animations: element.getAnimations().length,
        opacity: getComputedStyle(element).opacity,
      }));
      assert.deepEqual(thirdState, { animations: 0, opacity: '1' });
      // Below md the same card rises. Replay plays the three again, at the width the window has now.
      await page.setViewportSize({ width: 500, height: 900 });
      await page.getByRole('button', { name: 'Replay', exact: true }).click();
      const narrow = await atHalfOfPlay(page, second);
      assert.notEqual(narrow.translate, 'none');
      assert.equal(
        await page
          .locator(third)
          .evaluate((element) => element.getAnimations().length),
        0,
      );
      assert.deepEqual(await errors(), []);
    } finally {
      await browser.close();
    }
  });
}

/** The contrast ratio between the text of an element and what is painted under it, whatever the notation of the colors. */
const contrastOf = (locator) =>
  locator.evaluate((element) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    const luminance = () => {
      const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data]
        .slice(0, 3)
        .map((channel) => channel / 255)
        .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const paint = (color) => {
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
    };
    const grounds = [];
    for (let at = element; at; at = at.parentElement)
      grounds.unshift(getComputedStyle(at).backgroundColor);
    grounds.forEach(paint);
    const ground = luminance();
    paint(getComputedStyle(element).color);
    const [low, high] = [ground, luminance()].sort((a, b) => a - b);
    return (high + 0.05) / (low + 0.05);
  });

for (const name of browsers) {
  test(`the code in the notes of a component reads in both modes, in ${name}`, async () => {
    const browser = await browserTypes[name].launch();
    try {
      const page = await browser.newPage();
      await page.goto(`${base}/components/button/overview/`);
      const code = page
        .getByRole('complementary', { name: 'API notes' })
        .locator('code')
        .first();
      const dark = await contrastOf(code);
      assert.ok(dark >= 4.5, `in dark, the contrast is ${dark.toFixed(1)}`);
      await page.getByRole('button', { name: 'Switch to light mode' }).click();
      await page.waitForFunction(
        () => !document.body.classList.contains('dark'),
      );
      const light = await contrastOf(code);
      assert.ok(light >= 4.5, `in light, the contrast is ${light.toFixed(1)}`);
    } finally {
      await browser.close();
    }
  });
}
