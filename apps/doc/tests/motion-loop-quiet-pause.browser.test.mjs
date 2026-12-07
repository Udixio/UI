// Run against a built site, one engine at a time:
// MOTION_BROWSERS=chromium MOTION_DOC_URL=http://127.0.0.1:4342 node --test tests/motion-loop-quiet-pause.browser.test.mjs
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';
import { motionUrl } from './motion-url.mjs';

const base = process.env.MOTION_DOC_URL ?? 'http://localhost:4322';
const browserTypes = { chromium, firefox, webkit };
const browsers = (process.env.MOTION_BROWSERS ?? 'chromium')
  .split(',')
  .map((name) => name.trim());
const FRAMEWORKS = ['react', 'angular', 'svelte', 'html'];
/** The loops of the loop page that have a pause control, by the name of their example. */
const DEMOS = ['motion-loop', 'motion-loop-paused', 'motion-loop-band'];
const VIEWPORT = { width: 1280, height: 900 };
/** The control's opacity at rest, and once it shows. */
const AT_REST = '0';
const SHOWN = '1';

/** Two frames: the code after them has seen the page painted once. */
const frames = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );

/** The preview of one demo in one framework, on the loop page. */
const preview = (demo, framework) =>
  `.motion-usage[data-example="${demo}"] [data-example-panel][data-framework="${framework}"][data-view="preview"]`;

/** The group that holds a demo's moving area and its control: the element with the `group/loop` class. */
const group = (demo, framework) =>
  `${preview(demo, framework)} [class~="group/loop"]`;

/** The moving area of a demo: the first child of its group. */
const movingArea = (demo, framework) =>
  `${group(demo, framework)} > :first-child`;

/** The control as the accessibility tree names it: the one button of the group, Pause or Play. */
const controlOf = (page, demo, framework) =>
  page
    .locator(group(demo, framework))
    .getByRole('button', { name: /^(Pause|Play)$/ });

/** The control's element, hidden or not: how the DOM holds it. */
const controlNode = (page, demo, framework) =>
  page.locator(group(demo, framework)).locator('button');

/** Brings a demo into view and waits until its loop runs: a loop starts once its island is mounted. */
async function bringDemo(page, demo, framework) {
  await page.locator(preview(demo, framework)).first().scrollIntoViewIfNeeded();
  await page.waitForFunction(
    (selector) =>
      (document.querySelector(selector)?.getAnimations({ subtree: true })
        .length ?? 0) > 0,
    movingArea(demo, framework),
  );
  await page.waitForLoadState('networkidle');
  await frames(page);
}

/** Moves the pointer to the centre of the moving area. A spinning element is never still, so it is not hovered by locator. */
async function pointAtMovingArea(page, demo, framework) {
  const box = await page.locator(movingArea(demo, framework)).boundingBox();
  assert.ok(box !== null, 'the moving area has no box');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
}

/** The computed style of the control, read at once. */
function styleOf(locator) {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      display: style.display,
      opacity: style.opacity,
      boxes: element.getClientRects().length,
      transitionProperty: style.transitionProperty,
      transitionDuration: style.transitionDuration,
    };
  });
}

/** Waits until the control's computed opacity is the value: a fade ends at its value, not at its first frame. */
function waitForOpacity(locator, value) {
  return locator.evaluate(
    (element, expected) =>
      new Promise((resolve, reject) => {
        const started = performance.now();
        const check = () => {
          const opacity = getComputedStyle(element).opacity;
          if (opacity === expected) resolve(opacity);
          else if (performance.now() - started > 4000)
            reject(
              new Error(`the control's opacity is ${opacity}, not ${expected}`),
            );
          else requestAnimationFrame(check);
        };
        check();
      }),
    value,
  );
}

/** Waits until the control reads this text: a framework may render a new label a little after the press. */
function waitForLabel(locator, text) {
  return locator.evaluate(
    (element, expected) =>
      new Promise((resolve, reject) => {
        const started = performance.now();
        const check = () => {
          const read = element.textContent.trim();
          if (read === expected) resolve(read);
          else if (performance.now() - started > 4000)
            reject(new Error(`the control reads "${read}", not "${expected}"`));
          else requestAnimationFrame(check);
        };
        check();
      }),
    text,
  );
}

/** Presses Tab until the control has the focus. */
async function tabTo(page, locator) {
  const handle = await locator.elementHandle();
  for (let presses = 1; presses <= 600; presses += 1) {
    await page.keyboard.press('Tab');
    const focused = await page.evaluate(
      (element) => element === document.activeElement,
      handle,
    );
    if (focused) return presses;
  }
  throw new Error('Tab did not reach the control within 600 presses');
}

for (const name of browsers) {
  if (!Object.hasOwn(browserTypes, name))
    throw new Error(`Unknown MOTION_BROWSERS entry: ${name}`);
  const browserType = browserTypes[name];

  describe(name, () => {
    let browser;
    before(async () => {
      browser = await browserType.launch();
    });
    after(async () => {
      await browser?.close();
    });

    for (const demo of DEMOS) {
      for (const framework of FRAMEWORKS) {
        const label = `${demo} in ${framework}`;
        /** A new page on the loop page, in this framework, in a context of its own. */
        const open = async (options) => {
          const context = await browser.newContext({
            viewport: VIEWPORT,
            ...options,
          });
          const page = await context.newPage();
          await page.goto(base + motionUrl('loop', framework), {
            waitUntil: 'load',
          });
          return { context, page };
        };

        test(`${label}: the control is faint at rest and still announced, shows on hover of the moving area, and hides once the pointer leaves`, async () => {
          const { context, page } = await open({
            reducedMotion: 'no-preference',
          });
          try {
            await bringDemo(page, demo, framework);
            const control = controlOf(page, demo, framework);
            assert.equal(
              await control.count(),
              1,
              'the control is not announced at rest',
            );
            const rest = await styleOf(control);
            assert.equal(
              rest.opacity,
              AT_REST,
              'the control is not faint at rest',
            );
            assert.notEqual(rest.boxes, 0, 'the control has no box at rest');
            assert.equal(
              rest.transitionProperty,
              'opacity',
              'the control does not fade its opacity',
            );
            assert.notEqual(
              rest.transitionDuration,
              '0s',
              'the fade has no duration: the motion token did not resolve',
            );
            await pointAtMovingArea(page, demo, framework);
            await waitForOpacity(control, SHOWN);
            await page.mouse.move(0, 0);
            await waitForOpacity(control, AT_REST);
          } finally {
            await context.close();
          }
        });

        test(`${label}: a pointer press pauses the loop, and leaving the group hides the control again`, async () => {
          const { context, page } = await open({
            reducedMotion: 'no-preference',
          });
          try {
            await bringDemo(page, demo, framework);
            const control = controlOf(page, demo, framework);
            await pointAtMovingArea(page, demo, framework);
            await waitForOpacity(control, SHOWN);
            await control.click();
            await waitForLabel(control, 'Play');
            await page.waitForFunction(
              (selector) => {
                const animations =
                  document.querySelector(selector)?.getAnimations({
                    subtree: true,
                  }) ?? [];
                return (
                  animations.length > 0 &&
                  animations.every((item) => item.playState === 'paused')
                );
              },
              movingArea(demo, framework),
            );
            await page.mouse.move(0, 0);
            await waitForOpacity(control, AT_REST);
          } finally {
            await context.close();
          }
        });

        test(`${label}: Tab reaches the control, which shows with the keyboard focus`, async () => {
          const { context, page } = await open({
            reducedMotion: 'no-preference',
          });
          try {
            await bringDemo(page, demo, framework);
            const control = controlOf(page, demo, framework);
            await tabTo(page, control);
            await waitForOpacity(control, SHOWN);
            assert.equal(
              await control.evaluate((element) =>
                element.matches(':focus-visible'),
              ),
              true,
              'the focused control is not focus-visible',
            );
          } finally {
            await context.close();
          }
        });

        test(`${label}: on a device without hover the control stays visible with no pointer`, async () => {
          const { context, page } = await open({
            reducedMotion: 'no-preference',
            hasTouch: true,
          });
          try {
            const noHover = await page.evaluate(
              () => matchMedia('(hover: none)').matches,
            );
            assert.equal(
              noHover,
              true,
              'the emulation does not report a device without hover',
            );
            await bringDemo(page, demo, framework);
            await waitForOpacity(controlOf(page, demo, framework), SHOWN);
          } finally {
            await context.close();
          }
        });

        test(`${label}: under reduced motion the loop is still and its control is hidden`, async () => {
          const { context, page } = await open({ reducedMotion: 'reduce' });
          try {
            await page
              .locator(preview(demo, framework))
              .first()
              .scrollIntoViewIfNeeded();
            await page.waitForLoadState('networkidle');
            await frames(page);
            const node = controlNode(page, demo, framework);
            assert.equal(
              await node.count(),
              1,
              'the control is missing from the DOM',
            );
            const playing = await page.evaluate(
              (selector) =>
                document
                  .querySelector(selector)
                  .getAnimations({ subtree: true }).length,
              movingArea(demo, framework),
            );
            assert.equal(playing, 0, 'the loop plays under reduced motion');
            const style = await styleOf(node);
            assert.equal(
              style.display,
              'none',
              'the control is not hidden under reduced motion',
            );
            assert.equal(style.boxes, 0, 'the hidden control still has a box');
          } finally {
            await context.close();
          }
        });
      }
    }
  });
}
