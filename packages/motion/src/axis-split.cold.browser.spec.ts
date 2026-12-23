import { userEvent } from 'vitest/browser';
// The main entry registers the definitions' listener (src/index.ts); it does not load the axis-split entry.
import './index.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { animateStyle } from './animate.js';
import { attach, getBinding, type Attachment } from './attach.js';
import { CLAIM_LEVELS, claimsOf, type ClaimSource } from './claims.js';
import { defineMotion } from './define-motion.js';
import { axisSplitModule } from './axis-split-loader.js';
import { readKeyframes, type StyleKeyframe } from './keyframes.js';
import {
  expectNoJump,
  jumpStats,
  NO_JUMP,
  type Sample,
} from './test-utils/no-jump.js';
import {
  afterLoadCooldown,
  loadRequests,
  restoreLoads,
  watchLoads,
} from './test-utils/module-loads.js';
import { planTiming } from './timing-plan.js';

// The split per axis is cold in this file: nothing here imports its entry, which the page asks for when a split may become
// possible. The loads are requests to the dev server, which the browser fails while watched (src/test-utils/module-loads.ts).
// The tests run in order: the first three ask for the entry and fail its load, so the entry is still cold for the next one; the
// second restores the network and loads it, and the others find it there.
const AXIS = 'axis-split-entry';

const HOVER: ClaimSource = { level: CLAIM_LEVELS.hover, name: 'hover' };
const PRESS: ClaimSource = { level: CLAIM_LEVELS.press, name: 'press' };
const EVENT: ClaimSource = { level: CLAIM_LEVELS.event, name: 'event' };

const planFor = (
  frames: readonly StyleKeyframe[],
  contract: 'state' | 'event',
) => planTiming(readKeyframes(frames), { contract, scale: 1 });

let root: HTMLElement;
const made: Attachment[] = [];

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
});

afterEach(async () => {
  for (const attachment of made.splice(0)) attachment.detach();
  root.remove();
  await restoreLoads(AXIS);
  vi.restoreAllMocks();
});

/** Keeps an attachment the test made, so that it is detached after the test. */
function attached<T extends Attachment>(attachment: T): T {
  made.push(attachment);
  return attachment;
}

/** A 200 by 120 px element under the root. */
function element(): HTMLElement {
  const el = document.createElement('article');
  el.style.display = 'block';
  el.style.width = '200px';
  el.style.height = '120px';
  root.append(el);
  return el;
}

/** Frames until `done` holds, at most `cap` of them; resolves whether it holds. */
async function until(
  done: () => boolean | Promise<boolean>,
  cap = 300,
): Promise<boolean> {
  for (let frame = 0; frame < cap && !(await done()); frame++)
    await nextFrame();
  return await done();
}

/** Resolves at the next animation frame, with its timestamp. The test's own frames are not the registry's: they use the captured function. */
const realFrame = window.requestAnimationFrame.bind(window);
const nextFrame = (): Promise<number> =>
  new Promise((resolve) => realFrame(resolve));

function isBridgeFrame(frame: Keyframe | ComputedKeyframe): boolean {
  return (
    typeof frame.translate === 'string' && frame.translate.includes('var(')
  );
}

/** The animations of the bridges of an element: the holds that read the two axes of `translate` back through `var()`. */
function bridgeAnimationsOf(element: Element): Animation[] {
  return element
    .getAnimations()
    .filter(
      (animation) =>
        animation.effect instanceof KeyframeEffect &&
        animation.effect.getKeyframes().some(isBridgeFrame),
    );
}

/** The number of bridges of an element. */
function bridgesOf(element: HTMLElement): number {
  return bridgeAnimationsOf(element).length;
}

/** The number of bridges an element is given while `act` runs: each is counted as it is made. */

/** Waits `count` animation frames. */
async function frames(count: number): Promise<void> {
  for (let frame = 0; frame < count; frame++) await nextFrame();
}

/** The px components of the translate an element shows: `none` is zero, and a missing second value is zero. */
function translatePx(el: Element): [number, number] {
  const value = getComputedStyle(el).translate;
  if (value === 'none') return [0, 0];
  const [x, y = '0px'] = value.split(' ');
  return [Number.parseFloat(x), Number.parseFloat(y)];
}

/** Whether a claim of the element shows a channel on top, by the name of its source; undefined when no such claim is there. */
function topOf(
  el: HTMLElement,
  source: ClaimSource,
  channel: string,
): boolean | undefined {
  const views = claimsOf(el)
    .claims()
    .filter((view) => view.source === source.name && view.channel === channel);
  return views.length === 0 ? undefined : views.some((view) => view.top);
}

/** The progress of the transition an element plays on translate, or undefined while none runs. */
function progressOf(el: HTMLElement): number | undefined {
  const animation = el
    .getAnimations()
    .find(
      (other) =>
        other.effect instanceof KeyframeEffect &&
        other.effect.getKeyframes().some((frame) => 'translate' in frame),
    );
  const progress = animation?.effect?.getComputedTiming().progress;
  return typeof progress === 'number' ? progress : undefined;
}

describe('the split per axis, cold: the entry is asked for when a split may become possible', () => {
  it('[Axis 0] a motion defined with its axes timed apart asks for the entry at its definition', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await watchLoads(AXIS, 'all');
    defineMotion('cold-axis-apart', {
      keyframes: [{ x: 20, y: 20 }],
      timingBy: { x: { duration: 300, easing: 'linear' } },
    });
    expect(await until(async () => (await loadRequests(AXIS)) === 1, 60)).toBe(
      true,
    );
    expect(axisSplitModule()).toBeUndefined();
    // The request is counted when the page makes it; the warning comes when its load rejects, a frame or more later in WebKit.
    expect(await until(() => warn.mock.calls.length > 0, 120)).toBe(true);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('[Axis 1] one motion on one axis asks for nothing: a hover on y, hovered and left, and an animateStyle of y', async () => {
    await watchLoads(AXIS, 'all');
    defineMotion('cold-axis-y', { keyframes: [{ y: -4 }] });
    const el = element();
    attached(attach(el, { hover: 'cold-axis-y' }));
    expect(await until(() => getBinding(el, 'hover') !== undefined, 120)).toBe(
      true,
    );
    await userEvent.hover(el);
    await frames(10);
    await userEvent.unhover(el);
    await frames(10);
    animateStyle(element(), { y: 20 });
    await frames(10);
    expect(await loadRequests(AXIS)).toBe(0);
    expect(axisSplitModule()).toBeUndefined();
  });

  it('[Axis 3] an attachment whose motions write the two axes asks for the entry at the attach, before any pointer event', async () => {
    // Axis 0 failed a load of the entry: the next request is made once its cooldown has passed.
    await afterLoadCooldown();
    await watchLoads(AXIS, 'all');
    defineMotion('cold-axis-x', { keyframes: [{ x: 8 }] });
    attached(attach(element(), { hover: 'cold-axis-y', press: 'cold-axis-x' }));
    expect(await until(async () => (await loadRequests(AXIS)) > 0, 120)).toBe(
      true,
    );
    expect(axisSplitModule()).toBeUndefined();
  });

  it('[Axis 2] two claims that meet before the entry lands cover each other with no jump, and split in the task it lands', async () => {
    // The first request fails: the registry that waited is dropped with it (ruling 23), so the covering is what the page shows until
    // a claim asks again. The second request lands, and the landing splits both claims in its task.
    // Axis 3 failed a load of the entry just before: the first request is made once its cooldown has passed.
    await afterLoadCooldown();
    await watchLoads(AXIS, 1);
    const hoverFrames = [{ y: -40 }];
    const pressFrames = [{ x: 8 }];
    const el = element();
    const claims = claimsOf(el);
    const hover = claims.hold(
      HOVER,
      hoverFrames,
      planFor(hoverFrames, 'state'),
    );
    // The references: the hover alone, started in the task of the hover on el, and the press alone, started in the task of its press.
    const hoverTwin = element();
    claimsOf(hoverTwin).hold(HOVER, hoverFrames, planFor(hoverFrames, 'state'));
    let pressTwin: HTMLElement | undefined;
    const ys: Sample[] = [];
    const yRef: Sample[] = [];
    const xs: Sample[] = [];
    const xRef: Sample[] = [];
    const sample = async (): Promise<void> => {
      const t = await nextFrame();
      xs.push({ t, value: translatePx(el)[0] });
      ys.push({ t, value: translatePx(el)[1] });
      xRef.push({
        t,
        value: pressTwin === undefined ? 0 : translatePx(pressTwin)[0],
      });
      yRef.push({ t, value: translatePx(hoverTwin)[1] });
    };
    for (let frame = 0; frame < 300 && (progressOf(el) ?? 0) < 0.4; frame++)
      await sample();
    // The press, at 40 % of the hover, in the task of its twin.
    const pressPlan = planFor(pressFrames, 'state');
    const press = claims.hold(PRESS, pressFrames, pressPlan);
    pressTwin = element();
    claimsOf(pressTwin).hold(PRESS, pressFrames, pressPlan);
    for (let frame = 0; frame < 20; frame++) await sample();
    expect(await loadRequests(AXIS)).toBe(1);
    expect(axisSplitModule()).toBeUndefined();
    expect(topOf(el, PRESS, 'x')).toBe(true);
    expect(topOf(el, HOVER, 'y')).toBe(false);

    // A claim asks again, once the cooldown of the failed request has passed: the network is back, the entry lands, and both claims split
    // in its task.
    await afterLoadCooldown();
    await restoreLoads(AXIS);
    const again = claims.hold(PRESS, pressFrames, pressPlan);
    expect(await until(() => axisSplitModule() !== undefined, 300)).toBe(true);
    expect(topOf(el, HOVER, 'y')).toBe(true);
    expect(topOf(el, PRESS, 'x')).toBe(true);
    const near = (value: [number, number], target: [number, number]) =>
      Math.abs(value[0] - target[0]) < 0.5 &&
      Math.abs(value[1] - target[1]) < 0.5;
    for (
      let frame = 0;
      frame < 300 && !near(translatePx(el), [8, -40]);
      frame++
    )
      await sample();
    expectNoJump(xs, 'px', xRef);
    // While the hover is covered its y may stop where it is: it must not move faster than the hover alone does.
    expect(jumpStats(ys).maxMove).toBeLessThanOrEqual(
      jumpStats(yRef).maxMove + NO_JUMP.referencePx,
    );
    expect(near(translatePx(el), [8, -40])).toBe(true);
    hover.release();
    press.release();
    again.release();
    expect(await until(() => el.getAnimations().length === 0, 300)).toBe(true);
  });

  it('[Axis 4] once the entry is there, a claim that starts is counted before it shows', async () => {
    expect(axisSplitModule()).toBeDefined();
    const el = element();
    const claims = claimsOf(el);
    const hover = claims.hold(
      HOVER,
      [{ y: -40 }],
      planFor([{ y: -40 }], 'state'),
    );
    const play = claims.play(
      EVENT,
      [{ x: 20 }],
      planFor([{ x: 20 }], 'event'),
      'keep',
    );
    expect(bridgesOf(el)).toBe(1);
    expect(await play.handle.finished).toBe('finished');
    expect(translatePx(el)[0]).toBeCloseTo(20, 1);
    expect(await hover.handle.finished).toBe('finished');
    expect(topOf(el, HOVER, 'y')).toBe(true);
  });
});
