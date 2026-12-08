import '@udixio/motion/presets';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { defineMotion, getBinding } from '@udixio/motion';
import { press } from '@udixio/motion/presets';
import { Motion } from './motion';

// Nothing is mocked here: the motions run through the real core binding.

// A presence whose motion is not defined yet: its element is kept in the DOM while it waits.
@Component({
  standalone: true,
  imports: [Motion],
  template: `<div
    data-testid="box"
    udxPresence="angular-later-fade"
    [udxMotionPresent]="present()"
  ></div>`,
})
class LaterPresenceHost {
  readonly present = signal(true);
}

// A hover whose motion is not defined yet, and an app state that changes: nothing plays.
@Component({
  standalone: true,
  imports: [Motion],
  template: `<div
    data-testid="box"
    udxHover="angular-later-lift"
    [udxMotionState]="count()"
  ></div>`,
})
class LaterHoverHost {
  readonly count = signal(0);
}

// A press whose motion is not defined yet: its play is asked before the name lands.
@Component({
  standalone: true,
  imports: [Motion],
  template: `<p data-testid="box" udxPress="angular-wait-press"></p>`,
})
class WaitingHost {}

describe('Motion (Angular directive, real core)', () => {
  it('a presence set absent while its name waits keeps its element in the DOM', () => {
    const fixture = TestBed.createComponent(LaterPresenceHost);
    fixture.detectChanges();
    TestBed.flushEffects();
    const box = fixture.nativeElement.querySelector(
      '[data-testid="box"]',
    ) as HTMLElement;

    fixture.componentInstance.present.set(false);
    fixture.detectChanges();
    TestBed.flushEffects();

    expect(box.isConnected).toBe(true);
    fixture.destroy();
  });

  it('a motion not defined yet plays nothing: its trigger has no binding, and a state change plays nothing', () => {
    const fixture = TestBed.createComponent(LaterHoverHost);
    fixture.detectChanges();
    TestBed.flushEffects();
    const box = fixture.nativeElement.querySelector(
      '[data-testid="box"]',
    ) as HTMLElement;
    const starts: Event[] = [];
    box.addEventListener('motion-start', (event) => starts.push(event));

    fixture.componentInstance.count.set(1);
    fixture.detectChanges();
    TestBed.flushEffects();

    expect(getBinding(box, 'hover')).toBeUndefined();
    expect(starts).toHaveLength(0);
    fixture.destroy();
  });

  it('a play asked while its name waits returns a handle; the press binds once the name is defined', () => {
    const fixture = TestBed.createComponent(WaitingHost);
    fixture.detectChanges();
    TestBed.flushEffects();
    const element = fixture.nativeElement.querySelector(
      '[data-testid="box"]',
    ) as HTMLElement;
    const directive = fixture.debugElement.children[0].injector.get(Motion);

    expect(directive.play('angular-wait-press')).toBeDefined();
    expect(getBinding(element, 'press')).toBeUndefined();

    defineMotion('angular-wait-press', press.spec);
    expect(getBinding(element, 'press')).toBeDefined();
    fixture.destroy();
  });
});

// A presence that releases its element from the flow as it exits: the flow reaches the trigger through the directive's input.
defineMotion('angular-flow-rise', {
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
});

@Component({
  standalone: true,
  imports: [Motion],
  template: `<div
    data-testid="box"
    [udxPresence]="presence"
    [udxMotionPresent]="present()"
  ></div>`,
})
class ReleasingPresenceHost {
  readonly present = signal(true);
  readonly presence = { enter: 'angular-flow-rise', flow: 'release' } as const;
}

describe('Motion (Angular directive): the flow of a presence', () => {
  it('a presence given flow release through the directive takes its element out of the flow as it exits', () => {
    const fixture = TestBed.createComponent(ReleasingPresenceHost);
    fixture.detectChanges();
    TestBed.flushEffects();
    const box = fixture.nativeElement.querySelector(
      '[data-testid="box"]',
    ) as HTMLElement;
    expect(box.style.position).toBe('');

    fixture.componentInstance.present.set(false);
    fixture.detectChanges();
    TestBed.flushEffects();
    expect(box.style.position).toBe('absolute');
    fixture.destroy();
  });
});

// jsdom has no Web Animations API. An animation finishes once its duration has passed, on the real clock, and then calls its `onfinish`,
// which is how Angular lets an element leave. `animate` and the animation are browser APIs outside the repository, so they are the only
// things stubbed.
function timedAnimation(duration: number): EventTarget & {
  playState: string;
  onfinish: (() => void) | null;
} {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let resolve: () => void = () => undefined;
  const finished = new Promise<void>((done) => {
    resolve = done;
  });
  const animation = Object.assign(new EventTarget(), {
    finished,
    onfinish: null as (() => void) | null,
    playbackRate: 1,
    currentTime: 0,
    startTime: 0,
    effect: null,
    playState: 'running',
    play: () => undefined,
    pause: () => undefined,
    reverse: () => undefined,
    finish: () => {
      clearTimeout(timer);
      resolve();
      animation.onfinish?.();
    },
    cancel: () => {
      clearTimeout(timer);
      animation.playState = 'idle';
    },
    commitStyles: () => undefined,
    persist: () => undefined,
  });
  timer = setTimeout(() => {
    animation.playState = 'finished';
    resolve();
    animation.onfinish?.();
  }, duration);
  return animation;
}

/** The effect of an animation, for the probe of the easings that the engine makes before it animates: each easing is accepted. */
class TimedEffect {
  constructor(
    _target: Element,
    _frames: unknown,
    private readonly timing: { easing?: string },
  ) {}

  getTiming(): { easing: string } {
    return { easing: this.timing.easing ?? 'linear' };
  }
}

// A release presence on an element that `@if` removes: Angular keeps the element in the page until the directive lets it leave.
@Component({
  standalone: true,
  imports: [Motion],
  template: `@if (open()) {
    <div data-testid="box" [udxPresence]="presence"></div>
  }`,
})
class RemovedReleasingHost {
  readonly open = signal(true);
  readonly presence = { enter: 'angular-flow-rise', flow: 'release' } as const;
}

describe('Motion (Angular directive): the flow of a presence that @if removes', () => {
  beforeEach(() => {
    // Angular runs a leave (`animate.leave`) only with animations on: TestBed turns them off by default, and then removes the element at once.
    TestBed.configureTestingModule({ animationsEnabled: true });
    Object.defineProperty(window, 'KeyframeEffect', {
      configurable: true,
      value: TimedEffect,
    });
    Object.defineProperty(Element.prototype, 'animate', {
      configurable: true,
      value: (
        _keyframes: unknown,
        options?: { delay?: number; duration?: number },
      ) =>
        timedAnimation(
          Number(options?.delay ?? 0) + Number(options?.duration ?? 0),
        ),
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(Element.prototype, 'animate');
    Reflect.deleteProperty(window, 'KeyframeEffect');
  });

  it('flow release takes the removed element out of the flow as its exit starts, and Angular keeps it in the page until the exit has played', async () => {
    const fixture = TestBed.createComponent(RemovedReleasingHost);
    fixture.detectChanges();
    TestBed.flushEffects();
    const box = fixture.nativeElement.querySelector(
      '[data-testid="box"]',
    ) as HTMLElement;
    expect(box.style.position).toBe('');

    // Angular hands the element to the directive, which starts the exit: a macrotask later the exit is under way.
    fixture.componentInstance.open.set(false);
    fixture.detectChanges();
    TestBed.flushEffects();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(box.isConnected).toBe(true);
    expect(box.style.position).toBe('absolute');

    for (let waited = 0; box.isConnected && waited < 200; waited++) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    expect(box.isConnected).toBe(false);
    fixture.destroy();
  });
});
