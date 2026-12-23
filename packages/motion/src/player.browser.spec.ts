import { afterEach, describe, expect, it, vi } from 'vitest';
import { readAxisBase } from './axis-base.js';
import { channelsOf, readKeyframes, type MotionFrames } from './keyframes.js';
import { animateStyle } from './animate.js';
import { canAnimate, holdKeyframe, playPlan, reversePlay } from './player.js';
import { planTiming, type TimingPlan } from './timing-plan.js';

/** The timestamp of the next animation frame. */
const nextFrame = (): Promise<number> =>
  new Promise((resolve) => requestAnimationFrame(resolve));

describe('playPlan in the browser', () => {
  let mounted: HTMLElement[] = [];
  let styles: HTMLStyleElement[] = [];

  afterEach(() => {
    for (const element of mounted) element.remove();
    for (const style of styles) style.remove();
    mounted = [];
    styles = [];
  });

  /** A fresh element in the document, with the given inline style. */
  function mount(style = ''): HTMLElement {
    const element = document.createElement('div');
    element.setAttribute('style', style);
    document.body.append(element);
    mounted.push(element);
    return element;
  }

  /** Plans the frames as an event does, and plays them on the element, with the axis base read now. */
  function play(
    element: HTMLElement,
    frames: MotionFrames,
    options: {
      scale?: number;
      delay?: number;
      from?: 'first' | 'current';
      liveEnd?: boolean;
    } = {},
  ) {
    const plan = planTiming(frames, {
      contract: 'event',
      scale: options.scale ?? 1,
      delay: options.delay ?? 0,
    });
    return playPlan(element, frames, channelsOf(frames), plan, {
      base: readAxisBase(element),
      from: options.from ?? 'first',
      liveEnd: options.liveEnd ?? false,
    });
  }

  /** A paused animation that holds the element at scale 1.02, below any play started after it. */
  function holdAt102(element: HTMLElement): void {
    const lower = element.animate([{ scale: '1.02' }], {
      duration: 1000,
      fill: 'both',
    });
    lower.pause();
    lower.currentTime = 1000;
  }

  it('the first keyframe is painted in the calling task, during the delay too', async () => {
    const element = mount();
    const { handle } = play(
      element,
      readKeyframes([
        { opacity: 0, y: 24 },
        { opacity: 1, y: 0 },
      ]),
      { delay: 200 },
    );

    expect(getComputedStyle(element).opacity).toBe('0');
    expect(getComputedStyle(element).translate).toBe('0px 24px');

    let frames = 0;
    while (handle.currentTime < 150 && frames < 60) {
      await nextFrame();
      frames++;
      expect(getComputedStyle(element).opacity).toBe('0');
      expect(getComputedStyle(element).translate).toBe('0px 24px');
    }
    expect(frames).toBeGreaterThan(0);
  });

  it('from current starts where the element is', async () => {
    const element = mount();
    holdAt102(element);

    const played = play(
      element,
      readKeyframes([{ scale: 1 }, { scale: 1.04 }]),
      { from: 'current' },
    );

    expect(getComputedStyle(element).scale).toBe('1.02');
    expect(await played.handle.finished).toBe('finished');
    expect(getComputedStyle(element).scale).toBe('1.04');
  });

  it('from current with one keyframe goes from the values shown to that keyframe', async () => {
    const element = mount();
    holdAt102(element);

    const played = play(element, readKeyframes({ scale: 1.04 }), {
      from: 'current',
    });

    expect(getComputedStyle(element).scale).toBe('1.02');
    expect(await played.handle.finished).toBe('finished');
    expect(getComputedStyle(element).scale).toBe('1.04');
  });

  it('a motion that ends on height auto is played to the measured height', async () => {
    const element = mount();
    const content = document.createElement('div');
    content.style.height = '60px';
    element.append(content);
    const frames = readKeyframes([{ height: '20px' }, { height: 'auto' }]);
    const plan = planTiming(frames, {
      contract: 'event',
      timing: { duration: 200, easing: 'linear' },
      scale: 1,
    });
    const { handle, animations } = playPlan(
      element,
      frames,
      channelsOf(frames),
      plan,
      { base: readAxisBase(element), from: 'first' },
    );
    const [animation] = animations;
    animation.pause();
    animation.currentTime = 50;
    // A quarter of the way from 20px to the 60px that auto measures: 30px, where a discrete flip would show 20px.
    expect(parseFloat(getComputedStyle(element).height)).toBeCloseTo(30, 0);
    animation.finish();
    expect(getComputedStyle(element).height).toBe('60px');
    expect(await handle.finished).toBe('finished');
  });

  it('an auto size is measured above the animations of the element', async () => {
    // Under each animation the element is 20px high, and its content is 60px: the measure reads the content, not the 20px.
    const underAnimation: [string, (element: HTMLElement) => void][] = [
      [
        'a finished hold of height',
        (element) =>
          element
            .animate([{ height: '20px' }], { duration: 100, fill: 'forwards' })
            .finish(),
      ],
      [
        'a finished hold of block-size',
        (element) =>
          element
            .animate([{ blockSize: '20px' }], {
              duration: 100,
              fill: 'forwards',
            })
            .finish(),
      ],
      [
        'a running animation of height',
        (element) =>
          element.animate([{ height: '20px' }, { height: '20px' }], {
            duration: 10000,
          }),
      ],
    ];
    for (const [name, animate] of underAnimation) {
      const element = mount();
      const content = document.createElement('div');
      content.style.height = '60px';
      element.append(content);
      animate(element);
      const frames = readKeyframes([{ height: '20px' }, { height: 'auto' }]);
      const plan = planTiming(frames, {
        contract: 'event',
        timing: { duration: 200, easing: 'linear' },
        scale: 1,
      });
      const { handle, animations } = playPlan(
        element,
        frames,
        channelsOf(frames),
        plan,
        { base: readAxisBase(element), from: 'first' },
      );
      const [animation] = animations;
      animation.pause();
      animation.currentTime = 50;
      // A quarter of the way from 20px to the 60px the content measures: 30px, where a measure under the animation gives 20px.
      expect(parseFloat(getComputedStyle(element).height), name).toBeCloseTo(
        30,
        0,
      );
      animation.finish();
      expect(getComputedStyle(element).height, name).toBe('60px');
      expect(await handle.finished, name).toBe('finished');
    }
  });

  it('the measure leaves the inline size and its priority as they were', () => {
    for (const style of ['height: 45px', 'height: 45px !important']) {
      const element = mount(style);
      const content = document.createElement('div');
      content.style.height = '60px';
      element.append(content);
      const frames = readKeyframes([{ height: '20px' }, { height: 'auto' }]);
      const plan = planTiming(frames, {
        contract: 'event',
        timing: { duration: 200, easing: 'linear' },
        scale: 1,
      });
      playPlan(element, frames, channelsOf(frames), plan, {
        base: readAxisBase(element),
        from: 'first',
      });
      expect(element.style.getPropertyValue('height')).toBe('45px');
      expect(element.style.getPropertyPriority('height')).toBe(
        style.endsWith('!important') ? 'important' : '',
      );
    }
  });

  it('measuring auto starts no transition of the author on the size it measures', () => {
    // The measure writes auto above the element's animations, and reads it back: a transition on height must not start for that.
    const element = mount('height: 20px; transition: height 1s');
    const content = document.createElement('div');
    content.style.height = '60px';
    element.append(content);
    const frames = readKeyframes([{ height: '20px' }, { height: 'auto' }]);
    const plan = planTiming(frames, {
      contract: 'event',
      timing: { duration: 200, easing: 'linear' },
      scale: 1,
    });
    expect(getComputedStyle(element).transitionProperty).toBe('height');
    const { handle } = playPlan(element, frames, channelsOf(frames), plan, {
      base: readAxisBase(element),
      from: 'first',
    });
    expect(
      element
        .getAnimations()
        .filter((animation) => animation instanceof CSSTransition),
    ).toEqual([]);
    handle.cancel();
  });

  it('the measure restores the inline size when reading it throws', () => {
    const element = mount('height: 45px');
    const content = document.createElement('div');
    content.style.height = '60px';
    element.append(content);
    const frames = readKeyframes([{ height: '20px' }, { height: 'auto' }]);
    const plan = planTiming(frames, {
      contract: 'event',
      timing: { duration: 200, easing: 'linear' },
      scale: 1,
    });
    const base = readAxisBase(element);
    const read = vi
      .spyOn(window, 'getComputedStyle')
      .mockImplementationOnce(() => {
        throw new Error('the read failed');
      });
    try {
      expect(() =>
        playPlan(element, frames, channelsOf(frames), plan, {
          base,
          from: 'first',
        }),
      ).toThrow('the read failed');
    } finally {
      read.mockRestore();
    }
    expect(element.style.getPropertyValue('height')).toBe('45px');
    expect(element.style.getPropertyPriority('height')).toBe('');
  });

  it('liveEnd ends on the underlying value, even when the rest changes half-way', async () => {
    const style = document.createElement('style');
    style.textContent =
      '.rest { translate: 0px 0px; } .next { translate: 0px 40px; }';
    document.head.append(style);
    styles.push(style);
    const element = mount();
    element.className = 'rest';
    // A hold keeps the element 100px down, as a state does; the return replaces it.
    const hold = element.animate([{ translate: '0px 100px' }], {
      duration: 0,
      fill: 'forwards',
    });
    hold.persist();

    const played = play(element, readKeyframes({ y: 0 }), { liveEnd: true });
    hold.cancel();

    let frames = 0;
    while (
      played.handle.currentTime < played.handle.duration / 2 &&
      frames < 300
    ) {
      await nextFrame();
      frames++;
    }
    expect(frames).toBeGreaterThan(0);
    element.className = 'next';

    expect(await played.handle.finished).toBe('finished');
    expect(getComputedStyle(element).translate).toBe('0px 40px');
  });

  it('two groups share one handle, and cancel cancels both', async () => {
    const element = mount();
    const played = play(element, readKeyframes({ y: 24, opacity: 0 }));

    expect(played.animations).toHaveLength(2);
    played.handle.cancel();

    expect(element.getAnimations()).toHaveLength(0);
    expect(await played.handle.finished).toBe('cancelled');
  });

  it('a finished play keeps filling until its handle is cancelled', async () => {
    const element = mount();
    const played = play(element, readKeyframes({ opacity: 0 }));

    expect(await played.handle.finished).toBe('finished');
    expect(element.getAnimations()).toHaveLength(1);
    played.handle.cancel();

    expect(element.getAnimations()).toHaveLength(0);
    expect(getComputedStyle(element).opacity).toBe('1');
  });

  it('a cancelled play keeps the time it had when it was cancelled', async () => {
    const element = mount();
    const played = play(element, readKeyframes({ opacity: 0 }));
    expect(played.handle.duration).toBeGreaterThan(120);

    played.handle.seek(120);
    played.handle.cancel();
    await nextFrame();
    await nextFrame();

    expect(played.handle.currentTime).toBe(120);
  });

  it('the scale multiplies each duration, and the delay once', () => {
    const frames = readKeyframes([
      { opacity: 0, y: 24 },
      { opacity: 1, y: 0 },
    ]);
    const once = play(mount(), frames, { scale: 1, delay: 100 });
    const four = play(mount(), frames, { scale: 4, delay: 100 });

    expect(four.animations).toHaveLength(2);
    expect(four.handle.delay).toBe(400);
    once.animations.forEach((animation, index) => {
      const at1 = animation.effect?.getTiming();
      const at4 = four.animations[index].effect?.getTiming();
      expect(Number(at4?.delay)).toBe(400);
      expect(Number(at4?.duration)).toBe(4 * Number(at1?.duration));
    });
  });

  it('an unplayable timing ends the whole play at once, with a hold: all or nothing', () => {
    const element = mount();
    const frames = readKeyframes([
      { opacity: 0, y: 24 },
      { opacity: 0.5, y: 10 },
    ]);
    // The spring of the first group plays, but no browser accepts the second group's easing: none of the play animates.
    const plan: TimingPlan = {
      groups: [
        { channels: new Set(['opacity']), timing: 'spring.default.effects' },
        {
          channels: new Set(['y']),
          timing: { duration: 'duration.medium1', easing: 'not-an-easing(' },
        },
      ],
      delay: 0,
      scale: 1,
    };

    const played = playPlan(element, frames, channelsOf(frames), plan, {
      base: readAxisBase(element),
      from: 'first',
    });

    expect(played.animations).toHaveLength(0);
    const animations = element.getAnimations();
    expect(animations).toHaveLength(1);
    expect(animations[0].effect?.getTiming().duration).toBe(0);
    expect(getComputedStyle(element).opacity).toBe('0.5');
    expect(getComputedStyle(element).translate).toBe('0px 10px');

    played.handle.cancel();

    expect(element.getAnimations()).toHaveLength(0);
    expect(getComputedStyle(element).opacity).toBe('1');
  });

  it('a slide ends at rest on the spatial spring, which lasts longer than the effects spring of a fade', async () => {
    const slide = mount();
    const fade = mount();
    const moved = play(slide, readKeyframes([{ x: 24 }, { x: 0 }]));
    const faded = play(fade, readKeyframes([{ opacity: 0 }, { opacity: 1 }]));
    expect(moved.handle.duration).toBeGreaterThan(faded.handle.duration);
    expect(await moved.handle.finished).toBe('finished');
    expect(getComputedStyle(slide).translate).toMatch(/^(none|0px( 0px)?)$/);
  });

  it('a fade writes its own channel only: the scale, rotate and translate set inline stay as they were', async () => {
    const element = mount('scale: 2; rotate: 30deg; translate: 5px 6px;');
    const played = play(
      element,
      readKeyframes([{ opacity: 0 }, { opacity: 1 }]),
    );
    expect(element.style.scale).toBe('2');
    expect(element.style.rotate).toBe('30deg');
    expect(element.style.translate).toBe('5px 6px');
    expect(await played.handle.finished).toBe('finished');
    expect(element.style.scale).toBe('2');
    expect(element.style.rotate).toBe('30deg');
    expect(element.style.translate).toBe('5px 6px');
  });

  it('without WAAPI the end is written at once, finished resolves, and cancel removes it', async () => {
    const descriptor = Object.getOwnPropertyDescriptor(
      Element.prototype,
      'animate',
    );
    delete (Element.prototype as Partial<Element>).animate;
    try {
      const element = mount();
      expect(canAnimate(element)).toBe(false);

      const played = play(element, readKeyframes({ y: 24 }));

      expect(getComputedStyle(element).translate).toBe('0px 24px');
      expect(played.animations).toHaveLength(0);
      expect(await played.handle.finished).toBe('finished');

      played.handle.cancel();
      expect(getComputedStyle(element).translate).toBe('none');
    } finally {
      if (descriptor)
        Object.defineProperty(Element.prototype, 'animate', descriptor);
    }
  });

  it('a one-value hold of rotate reads exactly its value over a running rotate animation', async () => {
    const element = mount();
    const turning = element.animate(
      [{ rotate: '0deg' }, { rotate: '360deg' }],
      {
        duration: 1000,
        iterations: Infinity,
        easing: 'linear',
        fill: 'both',
      },
    );
    const hold = holdKeyframe(element, { rotate: '45deg' });
    // Frames pass while the animation turns underneath: the hold reads its own value, not a share of the turn.
    await nextFrame();
    await nextFrame();
    expect(turning.playState).toBe('running');
    expect(getComputedStyle(element).rotate).toBe('45deg');
    hold.cancel();
    turning.cancel();
  });

  it('canAnimate is true where the element has Element.prototype.animate', () => {
    expect(canAnimate(mount())).toBe(true);
  });

  it('a hold is one persisted animation until it is cancelled', async () => {
    const element = mount();
    const hold = holdKeyframe(element, { opacity: 0.5 });
    await nextFrame();

    expect(getComputedStyle(element).opacity).toBe('0.5');
    expect(element.style.opacity).toBe('');
    expect(element.getAnimations()).toHaveLength(1);

    hold.cancel();

    expect(element.getAnimations()).toHaveLength(0);
    expect(getComputedStyle(element).opacity).toBe('1');
  });

  it('a hold is persisted: a later animation covers it, and it applies again when that one ends', async () => {
    const element = mount();
    const hold = holdKeyframe(element, { opacity: 0.5 });
    const [holdAnimation] = element.getAnimations();
    const cover = element.animate([{ opacity: 0.9 }, { opacity: 0.9 }], {
      duration: 1000,
      fill: 'forwards',
    });
    await nextFrame();

    expect(holdAnimation.replaceState).toBe('persisted');
    expect(getComputedStyle(element).opacity).toBe('0.9');

    cover.cancel();

    expect(getComputedStyle(element).opacity).toBe('0.5');
    hold.cancel();
    expect(getComputedStyle(element).opacity).toBe('1');
  });

  /** Plays frames as one linear group of `duration` ms, from the values shown (`current`) or from their first keyframe. */
  function playLinear(
    element: HTMLElement,
    frames: MotionFrames,
    duration: number,
    options: { from?: 'first' | 'current'; repeat?: TimingPlan['repeat'] } = {},
  ) {
    const plan: TimingPlan = {
      groups: [
        {
          channels: new Set(channelsOf(frames)),
          timing: { duration, easing: 'linear' },
        },
      ],
      delay: 0,
      scale: 1,
      repeat: options.repeat,
    };
    return playPlan(element, frames, channelsOf(frames), plan, {
      base: readAxisBase(element),
      from: options.from ?? 'first',
    });
  }

  /** The opacity of an element now, as a number. */
  const opacityOf = (element: Element): number =>
    parseFloat(getComputedStyle(element).opacity);

  it('a group that had ended goes back on the time it is given', () => {
    const element = mount();
    const played = playLinear(
      element,
      readKeyframes([{ opacity: 0.2 }, { opacity: 0.8 }]),
      200,
    );
    played.handle.pause();
    played.handle.seek(200);
    reversePlay(played, 600);

    expect(opacityOf(element)).toBeCloseTo(0.8, 3);
    expect(
      element
        .getAnimations()
        .some((animation) => animation.playState === 'finished'),
    ).toBe(false);
    played.handle.seek(100);
    expect(opacityOf(element)).toBeCloseTo(0.5, 3);
    played.handle.seek(0);
    expect(opacityOf(element)).toBeCloseTo(0.2, 3);
  });

  it('a pair goes back through its first pass with no frame of anything else', async () => {
    const element = mount('opacity: 0.5');
    const played = playLinear(
      element,
      readKeyframes([{ opacity: 1 }, { opacity: 0.4 }]),
      1000,
      { from: 'current', repeat: { iterations: 2, alternate: true } },
    );
    expect(played.animations).toHaveLength(2);
    played.handle.pause();
    played.handle.seek(1500);
    expect(opacityOf(element)).toBeCloseTo(0.7, 3);
    played.handle.reverse();
    expect(opacityOf(element)).toBeCloseTo(0.7, 3);
    played.handle.seek(1010);
    expect(opacityOf(element)).toBeCloseTo(0.406, 3);
    played.handle.seek(990);
    expect(opacityOf(element)).toBeCloseTo(0.401, 3);
    played.handle.seek(500);
    expect(opacityOf(element)).toBeCloseTo(0.45, 3);
    played.handle.seek(0);
    played.handle.play();
    expect(await played.handle.finished).toBe('finished');
    expect(opacityOf(element)).toBeCloseTo(0.5, 3);
  });

  it('a paused group that goes backwards from beyond its end resumes on its time', async () => {
    const element = mount();
    const played = playLinear(
      element,
      readKeyframes([{ opacity: 0.2 }, { opacity: 0.8 }]),
      200,
    );
    played.handle.pause();
    played.handle.seek(200);
    reversePlay(played, 600);
    played.handle.play();
    await nextFrame();
    await nextFrame();

    expect(Number(played.animations[0].currentTime)).toBeGreaterThan(500);
  });

  it('reversed at time 0 a play is over at once, and an infinite one does not throw', async () => {
    const element = mount();
    const played = playLinear(
      element,
      readKeyframes([{ opacity: 0.2 }, { opacity: 0.8 }]),
      200,
    );
    reversePlay(played, 0);
    expect(opacityOf(element)).toBeCloseTo(0.2, 3);
    expect(await played.handle.finished).toBe('finished');

    const looping = mount();
    const loop = playLinear(
      looping,
      readKeyframes([{ opacity: 0.2 }, { opacity: 0.8 }]),
      200,
      { repeat: { iterations: Infinity, alternate: false } },
    );
    loop.handle.pause();
    loop.handle.seek(2500);
    expect(() => reversePlay(loop, 2500)).not.toThrow();
    loop.handle.seek(0);
    loop.handle.play();
    expect(await loop.handle.finished).toBe('finished');
  });

  it('a motion scaled to 0.5 keeps its distance: an appear starts 24px lower, and ends at rest', async () => {
    const element = mount();
    const { handle } = play(
      element,
      readKeyframes([
        { opacity: 0, y: 24 },
        { opacity: 1, y: 0 },
      ]),
      { scale: 0.5 },
    );
    handle.pause();
    handle.seek(0);
    expect(getComputedStyle(element).translate).toBe('0px 24px');
    handle.seek(handle.duration);
    handle.play();
    expect(await handle.finished).toBe('finished');
    expect(getComputedStyle(element).translate).toMatch(/^(none|0px( 0px)?)$/);
  });

  it('a provider that throws lands the play on its destination, and is reported once in development', async () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const element = mount();
    Object.defineProperty(element, 'animate', {
      value: () => {
        throw new Error('creation failed');
      },
    });
    const { handle } = play(
      element,
      readKeyframes([
        { opacity: 0, x: 24 },
        { opacity: 1, x: 0 },
      ]),
    );
    expect(getComputedStyle(element).opacity).toBe('1');
    expect(parseFloat(getComputedStyle(element).translate)).toBe(0);
    expect(await handle.finished).toBe('finished');
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });

  it('a second play on an element whose play threw is not reported again', async () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const element = mount();
    Object.defineProperty(element, 'animate', {
      value: () => {
        throw new Error('creation failed');
      },
    });
    const first = play(
      element,
      readKeyframes([{ opacity: 0 }, { opacity: 1 }]),
    ).handle;
    const second = play(
      element,
      readKeyframes([{ opacity: 0 }, { opacity: 1 }]),
    ).handle;
    expect(await first.finished).toBe('finished');
    expect(await second.finished).toBe('finished');
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });

  it('a provider that throws on an appear that ends on a percentage x paints that end inline', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const element = mount();
    Object.defineProperty(element, 'animate', {
      value: () => {
        throw new Error('creation failed');
      },
    });
    const { handle } = play(
      element,
      readKeyframes([
        { opacity: 0, x: '0%' },
        { opacity: 1, x: '-50%' },
      ]),
    );
    // The browser reads a zero y back away: -50% 0px is -50% in its serialization.
    expect(element.style.translate).toBe('-50%');
    expect(await handle.finished).toBe('finished');
    expect(element.style.translate).toBe('-50%');
  });

  it('a provider that throws on an appear that ends on a zero percentage x leaves the element at rest', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const element = mount();
    Object.defineProperty(element, 'animate', {
      value: () => {
        throw new Error('creation failed');
      },
    });
    const { handle } = play(
      element,
      readKeyframes([
        { opacity: 0, x: '-50%' },
        { opacity: 1, x: '0%' },
      ]),
    );
    expect(parseFloat(getComputedStyle(element).translate)).toBe(0);
    expect(await handle.finished).toBe('finished');
    expect(parseFloat(getComputedStyle(element).translate)).toBe(0);
  });

  it('a string x beside a number y is written as written: -50% stays a percentage and 8px stays px', () => {
    const element = mount();
    const { handle } = play(
      element,
      readKeyframes([
        { x: '-50%', y: 8 },
        { x: '-50%', y: 8 },
      ]),
    );
    handle.pause();
    handle.seek(0);
    expect(getComputedStyle(element).translate).toBe('-50% 8px');
    handle.cancel();
  });

  it('at rest an appear releases its scale, so that the stylesheet of the author sets it', async () => {
    const rule = document.createElement('style');
    rule.textContent = '.at-rest-q4 { scale: 1.05; }';
    document.head.append(rule);
    const element = mount();
    element.classList.add('at-rest-q4');
    const handle = animateStyle(
      element,
      [
        { opacity: 0, scale: 0.9 },
        { opacity: 1, scale: 1 },
      ],
      { timing: { duration: 100, easing: 'linear' }, atEnd: 'release' },
    );
    expect(await handle.finished).toBe('finished');
    expect(element.style.scale).toBe('');
    expect(parseFloat(getComputedStyle(element).scale)).toBeCloseTo(1.05);
    rule.remove();
  });

  it('a play in an iframe is read and written in the document of its element, and keeps an animation the element already has', async () => {
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    try {
      const doc = iframe.contentDocument!;
      const element = doc.createElement('div');
      doc.body.append(element);
      const existing = element.animate([{ opacity: 1 }, { opacity: 1 }], {
        duration: 10000,
      });
      const { handle } = play(
        element,
        readKeyframes([{ opacity: 0 }, { opacity: 1 }]),
      );
      expect(element.getAnimations()).toHaveLength(2);
      handle.pause();
      handle.seek(handle.duration / 2);
      const opacity = Number(
        iframe.contentWindow!.getComputedStyle(element).opacity,
      );
      expect(opacity).toBeGreaterThan(0);
      expect(opacity).toBeLessThan(1);
      handle.seek(handle.duration);
      handle.play();
      expect(await handle.finished).toBe('finished');
      expect(element.getAnimations()).toContain(existing);
      existing.cancel();
    } finally {
      iframe.remove();
    }
  });

  it('throws under the development checks for a list with no keyframe, or a keyframe with no property', () => {
    const element = mount();
    const plan = planTiming(readKeyframes({ opacity: 0 }), {
      contract: 'event',
      scale: 1,
    });
    const options = { base: readAxisBase(element), from: 'first' as const };
    const channels = new Set(['opacity']);

    expect(() =>
      playPlan(element, [] as unknown as MotionFrames, channels, plan, options),
    ).toThrow(TypeError);
    expect(() =>
      playPlan(
        element,
        [{ offset: 1 }] as unknown as MotionFrames,
        channels,
        plan,
        options,
      ),
    ).toThrow(TypeError);
  });
});
