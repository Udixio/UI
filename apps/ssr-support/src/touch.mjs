import assert from 'node:assert/strict';

/** How far apart the points of a gesture are, in CSS pixels, and in milliseconds: a finger is neither instant nor still. */
const STEP = 8;
const STEP_DURATION = 16;

/** Moves one finger over the page, from a point to another, through the input of the browser: it scrolls the page as a real one does. */
async function drag(page, from, by) {
  const session = await page.context().newCDPSession(page);
  const send = (type, touchPoints) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints });
  const steps = Math.ceil(Math.hypot(by.x, by.y) / STEP);
  await send('touchStart', [from]);
  for (let step = 1; step <= steps; step++) {
    await page.waitForTimeout(STEP_DURATION);
    await send('touchMove', [
      {
        x: from.x + (by.x * step) / steps,
        y: from.y + (by.y * step) / steps,
      },
    ]);
  }
  await send('touchEnd', []);
  await session.detach();
}

/** The slider of the page, with the point at the given share of its width. */
async function sliderAt(page, share) {
  const slider = page.getByRole('slider', { name: 'Volume' });
  await slider.evaluate((element) =>
    element.scrollIntoView({ block: 'center' }),
  );
  const box = await slider.boundingBox();
  return {
    slider,
    width: box.width,
    point: { x: box.x + box.width * share, y: box.y + box.height / 2 },
  };
}

const expectValue = (page, value) =>
  page.locator(`[role="slider"][aria-valuenow="${value}"]`).waitFor();

/** What each component has to do under a finger, on the page that every app shares, whose slider starts at 30 and steps by 10. */
export const TOUCH_SCENARIOS = {
  'Slider: a finger that scrolls the page over it leaves its value': async (
    page,
  ) => {
    const { slider, point } = await sliderAt(page, 0.8);
    const scrolled = () => page.evaluate(() => window.scrollY);
    const before = await scrolled();
    await drag(page, point, { x: 12, y: -160 });
    await page.waitForFunction((top) => window.scrollY > top + 50, before);
    assert.equal(await slider.getAttribute('aria-valuenow'), '30');
  },

  'Slider: a finger that slides along it moves its value, and not the page':
    async (page) => {
      const { point, width } = await sliderAt(page, 0.3);
      const before = await page.evaluate(() => window.scrollY);
      await drag(page, point, { x: width * 0.4, y: 12 });
      await expectValue(page, 70);
      assert.equal(await page.evaluate(() => window.scrollY), before);
    },

  'Slider: a tap moves its value there': async (page) => {
    const { point } = await sliderAt(page, 0.8);
    await page.touchscreen.tap(point.x, point.y);
    await expectValue(page, 80);
  },
};
