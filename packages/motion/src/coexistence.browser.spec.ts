import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { attach, getBinding, type Attachment } from './attach.js';
import {
  getMotion,
  motion,
  motionsWhenDefined,
  type MotionBinding,
} from './bind.js';
import { CLAIM_LEVELS, claimsOf } from './claims.js';
import { defineMotion } from './define-motion.js';
import { readKeyframes, type StyleKeyframe } from './keyframes.js';
import { defineTrigger } from './trigger.js';
import { planTiming } from './timing-plan.js';
import { expectNoJump, NO_JUMP, sampleFrames } from './test-utils/no-jump.js';

// The presets this spec used, defined here in the old model's writing under their names: the presets of the package are the ten of the new model (commit fb4ad31c).
const fade = defineMotion('fade', {
  verb: 'appear',
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
});
const parallax = defineMotion('parallax', {
  verb: 'scrub',
  keyframes: [{ y: 48 }, { y: -48 }],
  range: 'cross',
});
const press = defineMotion('press', {
  verb: 'emphasize',
  keyframes: [{ scale: 1 }, { scale: 0.96 }, { scale: 1 }],
});
const reflow = defineMotion('reflow', { verb: 'layout' });
// The split per axis is warm in this file: its entry is loaded before the first call.
import './axis-split-entry.js';

// The old bindings (`motion()`, `motionsWhenDefined()`) and the new triggers (`attach()`) on one element: a legacy binding claims the
// channels it writes, and a trigger given both ways is the new one (spec §5.1, §5.2).

defineMotion('co-lift', { keyframes: { scale: 1.1 } });
defineMotion('co-hold', { keyframes: { scale: 1.04 } });
defineMotion('co-right', { keyframes: { x: 8 } });
defineMotion('co-rise', {
  keyframes: [
    { opacity: 0, y: 24 },
    { opacity: 1, y: 0 },
  ],
});
defineMotion('co-drift', { keyframes: [{ y: 0 }, { y: 48 }] });
// The keyframes of the `slide` preset, over a second: the hover of X3 starts while the entry still plays.
defineMotion('co-slide', {
  verb: 'appear',
  keyframes: [
    { opacity: 0, y: 24 },
    { opacity: 1, y: 0 },
  ],
  timing: { duration: 'duration.extraLong4', easing: 'easing.linear' },
});
defineMotion('co-grow', {
  verb: 'appear',
  keyframes: [
    { opacity: 0, scale: 1 },
    { opacity: 1, scale: 1.1 },
  ],
});
// A state set by an event of the page, as a page's own state is: the twin of a covered state is set with it.
defineTrigger('co-set', {
  contract: 'state',
  watch(element, set) {
    const on = () => set(true);
    element.addEventListener('co-on', on);
    return () => element.removeEventListener('co-on', on);
  },
});

// A legacy disappear that ends on values it leaves inline: shown again, it takes its entered frame.
defineMotion('co-vanish', {
  verb: 'disappear',
  keyframes: [
    { opacity: 1, y: 0 },
    { opacity: 0, y: 24 },
  ],
});
// A reveal that repeats, and ends on a scale it leaves inline.
defineMotion('co-reveal', {
  verb: 'reveal',
  repeat: 'always',
  keyframes: [
    { opacity: 0, scale: 0.9 },
    { opacity: 1, scale: 1.1 },
  ],
});
defineMotion('co-fade', { keyframes: [{ opacity: 0 }, { opacity: 1 }] });
// An entry that ends on an opacity it leaves inline under reduced motion: the value a later hover reads.
defineMotion('co-dim', {
  verb: 'appear',
  keyframes: [{ opacity: 0 }, { opacity: 0.5 }],
});
// A legacy emphasis that, under reduced motion, shows its last keyframe at once: the value it leaves inline is not neutral.
defineMotion('co-pop', {
  verb: 'emphasize',
  keyframes: [{ scale: 1 }, { scale: 1.1 }],
});
// The legacy plays of the claims block at the end: a slow entry, a short one, a loop, and a manual play's motion.
defineMotion('co-entry', {
  verb: 'appear',
  keyframes: [
    { opacity: 0, y: 24 },
    { opacity: 1, y: 0 },
  ],
  timing: { duration: 'duration.extraLong4', easing: 'easing.linear' },
});
defineMotion('co-quick', {
  verb: 'appear',
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
  timing: { duration: 'duration.short1', easing: 'easing.linear' },
});
defineMotion('co-loop', {
  verb: 'loop',
  keyframes: [{ scale: 1 }, { scale: 1.1 }, { scale: 1 }],
});
defineMotion('co-glow', { keyframes: { opacity: 0.5 } });

let root: HTMLElement;
let reports: string[];
const made: Attachment[] = [];
const bound: MotionBinding[] = [];

/** Keeps an attachment the test made, so that it is detached after the test. */
function attached<T extends Attachment>(attachment: T): T {
  made.push(attachment);
  return attachment;
}

/** Keeps a legacy binding the test made, so that it is destroyed after the test. */
function legacy<T extends MotionBinding>(binding: T): T {
  bound.push(binding);
  return binding;
}

/** An element in the page, under the root of the test, with a box that a pointer can rest on. */
function element(): HTMLElement {
  const el = document.createElement('div');
  el.style.width = '120px';
  el.style.height = '80px';
  root.append(el);
  return el;
}

/** The next animation frame. */
const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Frames until `done` holds, at most `cap` of them; resolves whether it holds. */
async function until(done: () => boolean, cap = 300): Promise<boolean> {
  for (let frame = 0; frame < cap && !done(); frame++) await nextFrame();
  return done();
}

/** The scale an element shows now: `none` is the neutral 1. */
function scaleOf(el: Element): number {
  const value = getComputedStyle(el).scale;
  return value === 'none' ? 1 : Number.parseFloat(value);
}

/** The horizontal translation an element shows now, in px. */
function xOf(el: Element): number {
  const value = getComputedStyle(el).translate;
  return value === 'none' ? 0 : Number.parseFloat(value.split(' ')[0]);
}

/** The opacity an element shows now. */
const opacityOf = (el: Element): number =>
  Number.parseFloat(getComputedStyle(el).opacity);

/** The vertical translation an element shows now, in px. */
function yOf(el: Element): number {
  const value = getComputedStyle(el).translate;
  return value === 'none' ? 0 : Number.parseFloat(value.split(' ')[1] ?? '0');
}

/** A spacer of 200vh, so that the page scrolls far enough for an element to reach the top of the viewport. */
function spacer(): HTMLElement {
  const filler = document.createElement('div');
  filler.style.height = '200vh';
  return filler;
}

/** An element between two spacers: out of view until the page scrolls to it. */
function elementBelowFold(): HTMLElement {
  root.append(spacer());
  const el = element();
  root.append(spacer());
  return el;
}

/** Scrolls the page until the element is at the top of the viewport. */
function scrollToTop(el: Element): void {
  window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY);
}

/** The events an element receives from now on, as [type, trigger, phase, outcome]. */
function eventsOf(el: Element): unknown[][] {
  const log: unknown[][] = [];
  for (const type of ['motion-start', 'motion-end'] as const)
    el.addEventListener(type, (event) => {
      const { trigger, phase, outcome } = (event as CustomEvent).detail;
      log.push([type, trigger, phase, outcome]);
    });
  return log;
}

/** The development reports of the package that the test console received. */
const packageReports = (): string[] =>
  reports.filter((report) => report.startsWith('[@udixio/motion]'));

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
  reports = [];
  vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
    reports.push(args.map(String).join(' '));
  });
  vi.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => {
    reports.push(args.map(String).join(' '));
  });
});

afterEach(() => {
  for (const attachment of made.splice(0)) attachment.detach();
  for (const binding of bound.splice(0)) binding.destroy();
  vi.restoreAllMocks();
  root.remove();
  window.scrollTo(0, 0);
});

describe('a legacy binding and a new trigger on one element (spec §5)', () => {
  it('X1: a legacy fade and a hover lift both play, and both are bound', async () => {
    const el = element();
    const fading = legacy(motion(el, fade));
    attached(attach(el, { hover: 'co-lift' }));
    expect(opacityOf(el)).toBeLessThan(0.5);
    await userEvent.hover(el);
    expect(getMotion(el, 'presence')).toBe(fading);
    expect(getBinding(el, 'hover')).toBeDefined();
    expect(await until(() => Math.abs(scaleOf(el) - 1.1) < 0.005)).toBe(true);
    expect(await until(() => Math.abs(opacityOf(el) - 1) < 0.005)).toBe(true);
  });

  it("X2: a legacy emphasis over a held hover is seen, and ends on the hover's hold, with no frame at rest", async () => {
    const el = element();
    attached(attach(el, { hover: 'co-hold' }));
    await userEvent.hover(el);
    expect(await until(() => Math.abs(scaleOf(el) - 1.04) < 0.005)).toBe(true);
    const handle = legacy(motion(el, press)).play();
    expect(handle).toBeDefined();
    let ended = false;
    void handle!.finished.then(() => {
      ended = true;
    });
    const during: number[] = [];
    for (let frame = 0; frame < 300 && !ended; frame++) {
      during.push(scaleOf(el));
      await nextFrame();
    }
    expect(ended).toBe(true);
    // The press dips below the hold while it plays.
    expect(Math.min(...during)).toBeLessThan(1);
    // Once it has ended, the hold shows at the next read and in every frame after.
    const after: number[] = [];
    for (let frame = 0; frame < 4; frame++) {
      after.push(scaleOf(el));
      await nextFrame();
    }
    for (const value of after)
      expect(Math.abs(value - 1.04)).toBeLessThan(0.005);
  });

  it('X3: a hover that starts during a legacy entry is covered until the entry ends, then arrives with no jump', async () => {
    const el = element();
    const twin = element();
    const entry = legacy(motion(el, 'co-slide'));
    // The entry claims the translation on both axes, so the hover on x is covered by it.
    const claimed = claimsOf(el)
      .claims()
      .filter((view) => view.source === 'legacy:appear')
      .map((view) => view.channel);
    expect(claimed).toEqual(expect.arrayContaining(['x', 'y']));
    let entryEnded = false;
    // The twin's state is set in the task in which the entry ends, so that its transition starts with the arrival on the element.
    void entry.handle!.finished.then(() => {
      entryEnded = true;
      twin.dispatchEvent(new Event('co-on'));
    });
    // The entry is paused while the pointer comes in, so that the pointer can rest on the element; it plays on once the hover has started.
    entry.handle!.pause();
    attached(attach(el, { hover: 'co-right' }));
    attached(attach(twin, { triggers: { 'co-set': 'co-right' } }));
    await userEvent.hover(el);
    entry.handle!.play();
    expect(entryEnded).toBe(false);
    const covered: number[] = [];
    for (let frame = 0; frame < 300 && !entryEnded; frame++) {
      covered.push(xOf(el));
      await nextFrame();
    }
    expect(entryEnded).toBe(true);
    expect(Math.max(...covered.map(Math.abs))).toBeLessThan(0.5);
    const twinValues: number[] = [];
    const samples = await sampleFrames(() => {
      twinValues.push(xOf(twin));
      return xOf(el);
    }, 60);
    expectNoJump(
      samples,
      'px',
      samples.map((sample, index) => ({
        t: sample.t,
        value: twinValues[index],
      })),
    );
    expect(await until(() => Math.abs(xOf(el) - 8) < 0.01)).toBe(true);
  });

  it('A8: a legacy claim that arrives on a split property merges it in that task: no axis is written after it, and nothing jumps', async () => {
    const el = element();
    const claims = claimsOf(el);
    const plan = (frames: StyleKeyframe[]) =>
      planTiming(readKeyframes(frames), { contract: 'state', scale: 1 });
    // A hover on y and a press on x: the property is split, and each axis shows its own claim.
    const hover = claims.hold(
      { level: CLAIM_LEVELS.hover, name: 'hover' },
      [{ y: 24 }],
      plan([{ y: 24 }]),
    );
    expect(await hover.handle.finished).toBe('finished');
    const press = claims.hold(
      { level: CLAIM_LEVELS.press, name: 'press' },
      [{ x: 0 }],
      plan([{ x: 0 }]),
    );
    expect(await press.handle.finished).toBe('finished');
    expect(
      el
        .getAnimations()
        .some(
          (animation) =>
            animation.effect instanceof KeyframeEffect &&
            animation.effect
              .getKeyframes()
              .some((frame) => '--udx-motion-axis-y' in frame),
        ),
    ).toBe(true);
    const shown = () => {
      const [x, y] = getComputedStyle(el).translate.split(' ');
      return [Number.parseFloat(x), Number.parseFloat(y ?? '0')];
    };
    const before = shown();
    // A legacy entry covers both axes and starts at rest on x and at the hover's y: the arrival changes nothing on screen.
    legacy(motion(el, 'co-slide'));
    const after = shown();
    expect(Math.abs(after[0] - before[0])).toBeLessThan(NO_JUMP.referencePx);
    expect(Math.abs(after[1] - before[1])).toBeLessThan(NO_JUMP.referencePx);
    expect(
      el
        .getAnimations()
        .some(
          (animation) =>
            animation.effect instanceof KeyframeEffect &&
            animation.effect
              .getKeyframes()
              .some(
                (frame) =>
                  '--udx-motion-axis-x' in frame ||
                  '--udx-motion-axis-y' in frame,
              ),
        ),
    ).toBe(false);
    press.release();
    hover.release();
  });

  it("X4: a legacy fade bound before a presence rise is destroyed by it: one entry, the presence's, and one report", async () => {
    const el = element();
    const twin = element();
    const fading = legacy(motion(el, fade));
    const log = eventsOf(el);
    attached(attach(el, { presence: 'co-rise' }));
    attached(attach(twin, { presence: 'co-rise' }));
    expect(getMotion(el, 'presence')).toBeUndefined();
    expect(fading.handle).toBeNull();
    // The entry of the presence alone: the legacy entry's animation is gone with its binding.
    expect(el.getAnimations()).toHaveLength(twin.getAnimations().length);
    expect(
      await until(() => log.some((entry) => entry[0] === 'motion-end')),
    ).toBe(true);
    expect(
      log.filter(
        (entry) => entry[0] === 'motion-start' && entry[1] === 'presence',
      ),
    ).toHaveLength(1);
    expect(packageReports()).toEqual([
      '[@udixio/motion] "fade" ignored: this element has a presence trigger ("co-rise"), which takes the place of a legacy presence.',
    ]);
  });

  it('X4: a presence rise given before a legacy fade leaves the fade unbound, with one report', () => {
    const el = element();
    const twin = element();
    attached(attach(el, { presence: 'co-rise' }));
    attached(attach(twin, { presence: 'co-rise' }));
    const [deferred] = motionsWhenDefined(el, [fade]);
    expect(deferred).toBeDefined();
    expect(getMotion(el, 'presence')).toBeUndefined();
    expect(el.getAnimations()).toHaveLength(twin.getAnimations().length);
    expect(packageReports()).toEqual([
      '[@udixio/motion] "fade" ignored: this element has a presence trigger ("co-rise"), which takes the place of a legacy presence.',
    ]);
  });

  it('X4: an inline presence takes the place of a legacy fade, and its report names no motion', () => {
    const el = element();
    legacy(motion(el, fade));
    attached(
      attach(el, { presence: { keyframes: [{ opacity: 0 }, { opacity: 1 }] } }),
    );
    expect(getMotion(el, 'presence')).toBeUndefined();
    expect(packageReports()).toEqual([
      '[@udixio/motion] "fade" ignored: this element has a presence trigger, which takes the place of a legacy presence.',
    ]);
  });

  it('X5: a legacy entry that ends on a value it leaves inline records nothing, and a later hover reads that value', async () => {
    const el = element();
    const entry = legacy(motion(el, 'co-grow'));
    await entry.handle!.finished;
    expect(el.style.scale).toBe('1.1');
    expect(claimsOf(el).claims()).toEqual([]);
    attached(attach(el, { hover: 'co-right' }));
    await userEvent.hover(el);
    expect(await until(() => Math.abs(xOf(el) - 8) < 0.01)).toBe(true);
    // The hover moves x and leaves the scale where the entry left it.
    expect(Math.abs(scaleOf(el) - 1.1)).toBeLessThan(0.005);
  });

  it('X5 under reduced motion: a legacy entry ends on the value it leaves inline; the registry lists nothing, and a later hover reads it', async () => {
    document.documentElement.dataset.motionPolicy = 'reduce';
    try {
      const el = element();
      const entry = legacy(motion(el, 'co-dim'));
      await entry.handle!.finished;
      // The fade of the reduced form ends on the opacity the motion names: not neutral, so it stays inline.
      expect(el.style.opacity).toBe('0.5');
      expect(claimsOf(el).claims()).toEqual([]);
      attached(attach(el, { hover: 'co-right' }));
      await userEvent.hover(el);
      expect(await until(() => Math.abs(xOf(el) - 8) < 0.01)).toBe(true);
      expect(Math.abs(opacityOf(el) - 0.5)).toBeLessThan(0.005);
      expect(el.style.opacity).toBe('0.5');
    } finally {
      delete document.documentElement.dataset.motionPolicy;
    }
  });

  it('a legacy disappear shown again leaves no stale value: a hover on { x: 8 } keeps y at rest', async () => {
    const el = element();
    const vanishing = legacy(motion(el, 'co-vanish'));
    await vanishing.setPresent(false);
    await vanishing.setPresent(true);
    expect(claimsOf(el).claims()).toEqual([]);
    expect(Math.abs(opacityOf(el) - 1)).toBeLessThan(0.005);
    attached(attach(el, { hover: 'co-right' }));
    await userEvent.hover(el);
    expect(await until(() => Math.abs(xOf(el) - 8) < 0.01)).toBe(true);
    expect(Math.abs(yOf(el))).toBeLessThan(0.01);
  });

  it('under a motion scale of 0.5, a legacy entry keeps its distance and leaves the value it shows inline, and a hover reads that value', async () => {
    root.style.setProperty('--udx-motion-scale', '0.5');
    const el = element();
    const entry = legacy(motion(el, 'co-grow'));
    await entry.handle!.finished;
    const inline = scaleOf(el);
    // The keyframe 1.1 at its full distance: the motion scale does not change a distance.
    expect(Math.abs(inline - 1.1)).toBeLessThan(0.005);
    attached(attach(el, { hover: 'co-right' }));
    await userEvent.hover(el);
    expect(await until(() => Math.abs(xOf(el) - 8) < 0.01)).toBe(true);
    expect(Math.abs(scaleOf(el) - inline)).toBeLessThan(0.005);
  });

  it('a repeating reveal that ends on a value it leaves inline shows its first frame while it waits out of view', async () => {
    const el = elementBelowFold();
    const reveal = legacy(motion(el, 'co-reveal'));
    // The observer reports the state the element is bound in: out of view, before the page scrolls to it.
    await nextFrame();
    await nextFrame();
    scrollToTop(el);
    expect(await until(() => reveal.handle !== null)).toBe(true);
    const first = reveal.handle!;
    await first.finished;
    expect(Math.abs(scaleOf(el) - 1.1)).toBeLessThan(0.005);
    expect(claimsOf(el).claims()).toEqual([]);

    window.scrollTo(0, 0);
    expect(await until(() => el.style.opacity === '0')).toBe(true);
    expect(Math.abs(scaleOf(el) - 0.9)).toBeLessThan(0.005);

    scrollToTop(el);
    expect(
      await until(() => reveal.handle !== first && reveal.handle !== null),
    ).toBe(true);
    await reveal.handle!.finished;
    expect(Math.abs(scaleOf(el) - 1.1)).toBeLessThan(0.005);
    expect(claimsOf(el).claims()).toEqual([]);
  });

  it('O7: a second attachment that names a presence the element holds attaches nothing, and takes no kind until the first drops its presence', async () => {
    const el = element();
    const first = attached(attach(el, { presence: 'co-rise' }));
    const second = attached(attach(el, { presence: 'co-fade' }));
    expect(second.binding('presence')).toBeUndefined();
    expect(packageReports()).toEqual([
      '[@udixio/motion] "presence" is already attached to this element by another attachment: this one does not attach it, and the first one keeps it.',
    ]);
    first.update({});
    expect(second.binding('presence')).toBeUndefined();
    // Nothing holds the presence now: a legacy presence binds.
    const fading = legacy(motion(el, fade));
    expect(getMotion(el, 'presence')).toBe(fading);
    expect(second.binding('presence')).toBeUndefined();
  });

  it('a legacy presence that a new trigger destroyed is not bound again when the trigger is detached', () => {
    const el = element();
    legacy(motion(el, fade));
    const rise = attached(attach(el, { presence: 'co-rise' }));
    expect(getMotion(el, 'presence')).toBeUndefined();
    rise.detach();
    expect(getMotion(el, 'presence')).toBeUndefined();
  });

  it('a scroll attached before a legacy parallax leaves the scrub unbound, with one report', async () => {
    const el = element();
    attached(attach(el, { scroll: 'co-drift' }));
    expect(await until(() => getBinding(el, 'scroll') !== undefined)).toBe(
      true,
    );
    legacy(motion(el, parallax));
    expect(getMotion(el, 'view')).toBeUndefined();
    expect(packageReports()).toEqual([
      '[@udixio/motion] "parallax" ignored: this element has a scroll trigger ("co-drift"), which takes the place of a legacy scrub.',
    ]);
  });

  it('a legacy parallax bound before a scroll is destroyed by it, with one report', async () => {
    const el = element();
    const scrub = legacy(motion(el, parallax));
    expect(getMotion(el, 'view')).toBe(scrub);
    attached(attach(el, { scroll: 'co-drift' }));
    expect(await until(() => getBinding(el, 'scroll') !== undefined)).toBe(
      true,
    );
    expect(getMotion(el, 'view')).toBeUndefined();
    expect(packageReports()).toEqual([
      '[@udixio/motion] "parallax" ignored: this element has a scroll trigger ("co-drift"), which takes the place of a legacy scrub.',
    ]);
  });

  it('[Y3] layout with the old reflow on one element: one flight, the legacy one refused and reported', () => {
    const el = element();
    const legacyFlight = legacy(motion(el, reflow));
    attached(attach(el, { layout: true }, { development: true }));
    expect(getMotion(el, 'layout')).toBeUndefined();
    expect(legacyFlight.handle).toBeNull();
    expect(getBinding(el, 'layout')).toBeDefined();
    expect(packageReports()).toHaveLength(1);
    expect(packageReports()[0]).toContain('"reflow" ignored');
  });
});

describe('legacy claims made in their call (spec §5.1)', () => {
  /** The views of the legacy claims that an element holds now. */
  const legacyClaimsOf = (el: HTMLElement) =>
    claimsOf(el)
      .claims()
      .filter((view) => view.source.startsWith('legacy:'));

  it('a legacy play is listed in its call, at the level of a presence, and its claim ends with the play', async () => {
    const el = element();
    const entry = legacy(motion(el, 'co-entry'));
    entry.handle!.pause();
    expect(legacyClaimsOf(el).length).toBeGreaterThan(0);
    expect(
      legacyClaimsOf(el).every((view) => view.level === CLAIM_LEVELS.presence),
    ).toBe(true);
    entry.handle!.play();
    expect(await entry.handle!.finished).toBe('finished');
    expect(legacyClaimsOf(el)).toEqual([]);
  });

  it('a manual play made on an element covered by a legacy entry is listed above it, and the legacy claim is the one seen', () => {
    const el = element();
    legacy(motion(el, 'co-entry')).handle!.pause();
    const attachment = attached(attach(el, {}));
    attachment.play('co-glow');
    const opacity = claimsOf(el)
      .claims()
      .filter((view) => view.channel === 'opacity');
    const legacyView = opacity.find((view) => view.source === 'legacy:appear');
    const manual = opacity.find((view) => view.source === 'manual');
    // Listed, not the top: the legacy entry's claim is the one seen.
    expect(legacyView).toMatchObject({
      level: CLAIM_LEVELS.presence,
      top: true,
    });
    expect(manual).toBeDefined();
    expect(manual?.top).toBe(false);
  });

  it("a legacy loop is claimed at the driver's level, and a manual play is the top above it", () => {
    const el = element();
    legacy(motion(el, 'co-loop'));
    const loop = legacyClaimsOf(el);
    expect(loop.length).toBeGreaterThan(0);
    expect(loop.every((view) => view.level === CLAIM_LEVELS.driver)).toBe(true);
    const attachment = attached(attach(el, {}));
    attachment.play('co-lift');
    const scale = claimsOf(el)
      .claims()
      .filter((view) => view.channel === 'scaleX');
    expect(scale.find((view) => view.source === 'legacy:loop')?.top).toBe(
      false,
    );
    expect(scale.find((view) => view.source === 'manual')?.top).toBe(true);
  });

  it('a legacy play that ended, and a binding destroyed, leave no claim', async () => {
    const quickEl = element();
    const quick = legacy(motion(quickEl, 'co-quick'));
    expect(await quick.handle!.finished).toBe('finished');
    expect(legacyClaimsOf(quickEl)).toEqual([]);
    const destroyedEl = element();
    const destroyed = legacy(motion(destroyedEl, 'co-entry'));
    expect(legacyClaimsOf(destroyedEl).length).toBeGreaterThan(0);
    destroyed.destroy();
    expect(legacyClaimsOf(destroyedEl)).toEqual([]);
  });
});

describe('a trigger that fails as it binds takes no kind (spec §4.1, §5.1)', () => {
  it('a legacy parallax binds beside an in-view whose observer throws as it binds, and no report names the parallax', () => {
    const el = element();
    // A margin that is no length: the observer of the in-view throws as it binds, so the trigger is contained and not bound.
    attached(attach(el, { inView: { motion: 'co-fade', margin: 'banana' } }));
    expect(reports.some((report) => report.includes('"in-view"'))).toBe(true);
    expect(getBinding(el, 'in-view')).toBeUndefined();
    const scrub = legacy(motion(el, parallax));
    expect(getMotion(el, 'view')).toBe(scrub);
    expect(reports.filter((report) => report.includes('"parallax"'))).toEqual(
      [],
    );
  });
});

describe('a trigger that waits for its motion takes its kind (spec §5.1)', () => {
  it('a presence waiting for its motion refuses a legacy fade until it binds, and still refuses one once bound', () => {
    const el = element();
    attached(attach(el, { presence: 'co-late-fade' }));
    expect(getBinding(el, 'presence')).toBeUndefined();
    legacy(motion(el, fade));
    expect(getMotion(el, 'presence')).toBeUndefined();
    expect(packageReports()).toEqual([
      '[@udixio/motion] "fade" ignored: this element has a presence trigger ("co-late-fade"), which takes the place of a legacy presence.',
    ]);
    defineMotion('co-late-fade', {
      keyframes: [{ opacity: 0 }, { opacity: 1 }],
    });
    expect(getBinding(el, 'presence')).toBeDefined();
    legacy(motion(el, fade));
    expect(getMotion(el, 'presence')).toBeUndefined();
  });
});
