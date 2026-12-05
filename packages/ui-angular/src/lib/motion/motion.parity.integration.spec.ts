import { Component, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import {
  attachmentsOf,
  defineMotion,
  getBinding,
  getMotion,
  isMotionDevelopment,
  triggerNamesOf,
  type MotionEndEvent,
  type MotionStartEvent,
} from '@udixio/motion';
import { Motion } from './motion';

// The motions run through the real core binding, and nothing is mocked. jsdom has no Web Animations API, so what this file proves is the
// wiring of the directive to the core: the attachments, their bindings and the events. The playing of a motion is the core's own tests.
defineMotion('parity-lift', { keyframes: { scale: 1.04 } });
defineMotion('parity-dip', { keyframes: { scale: 0.96 } });
defineMotion('parity-rise', { keyframes: [{ opacity: 0 }, { opacity: 1 }] });
defineMotion('parity-emphasis', {
  verb: 'emphasize',
  keyframes: [{ scale: 1 }, { scale: 1.04 }, { scale: 1 }],
});
defineMotion('shake', {
  verb: 'emphasize',
  keyframes: [{ scale: 1 }, { scale: 1.02 }, { scale: 1 }],
});
defineMotion('parity-pulse', {
  verb: 'emphasize',
  keyframes: [{ scale: 1 }, { scale: 0.96 }, { scale: 1 }],
});

// The core reports what it cannot check in development, on the console. jsdom has no Web Animations API, so no play reaches its
// destination: its two reports of an outcome (`support-unknown`, `ends away from rest`) are the environment's, and the only ones this
// file allows. Any other report fails the test that made it. The checks stay on: a report of the core is a wiring bug to see.
const JSDOM_REPORTS = [/support-unknown/, /ends away from rest/];

/** The text of a console call: its strings as they are, and its objects as they print, with their JSON. */
function textOf(args: unknown[]): string {
  return args
    .map((arg) => {
      if (typeof arg === 'string') return arg;
      try {
        return `${String(arg)} ${JSON.stringify(arg) ?? ''}`.trim();
      } catch {
        return String(arg);
      }
    })
    .join(' ');
}

/** The reports the core sent to the console during the test. */
let reports: string[] = [];

beforeEach(() => {
  reports = [];
  const record = (...args: unknown[]): void => {
    reports.push(textOf(args));
  };
  jest.spyOn(console, 'warn').mockImplementation(record);
  jest.spyOn(console, 'error').mockImplementation(record);
});

afterEach(async () => {
  // A play can settle after the test body: its report belongs to this test.
  await settle();
  jest.restoreAllMocks();
  const unexpected = reports.filter(
    (report) => !JSDOM_REPORTS.some((allowed) => allowed.test(report)),
  );
  expect(unexpected).toEqual([]);
});

// Every trigger input of the directive on one element, each driven by a signal: an input left undefined gives no trigger.
@Component({
  standalone: true,
  imports: [Motion],
  template: `
    @if (shown()) {
      <div
        data-testid="el"
        [udxPresence]="presence()"
        [udxChange]="change()"
        [udxChangeWatch]="changeWatch()"
        [udxInView]="inView()"
        [udxHover]="hover()"
        [udxFocus]="focus()"
        [udxPress]="press()"
        [udxScroll]="scroll()"
        [udxPointer]="pointer()"
        [udxLoop]="loop()"
        [udxLayout]="layout()"
        [udxLayoutWatch]="layoutWatch()"
        [udxMotionStates]="states()"
        [udxMotionState]="state()"
        [udxMotionTriggers]="triggers()"
        [udxMotionStagger]="stagger()"
        [udxMotionSplit]="split()"
        (udxMotionStart)="starts.push($event)"
        (udxMotionEnd)="ends.push($event)"
      >
        <span data-testid="child"></span>
      </div>
    }
  `,
})
class TriggersHost {
  readonly shown = signal(true);
  readonly presence = signal<unknown>(undefined);
  readonly change = signal<unknown>(undefined);
  readonly changeWatch = signal<unknown>(undefined);
  readonly inView = signal<unknown>(undefined);
  readonly hover = signal<unknown>(undefined);
  readonly focus = signal<unknown>(undefined);
  readonly press = signal<unknown>(undefined);
  readonly scroll = signal<unknown>(undefined);
  readonly pointer = signal<unknown>(undefined);
  readonly loop = signal<unknown>(undefined);
  readonly layout = signal<unknown>(undefined);
  readonly layoutWatch = signal<unknown>(undefined);
  readonly states = signal<unknown>(undefined);
  readonly state = signal<unknown>(undefined);
  readonly triggers = signal<unknown>(undefined);
  readonly stagger = signal<unknown>(undefined);
  readonly split = signal<unknown>(undefined);
  readonly starts: unknown[] = [];
  readonly ends: unknown[] = [];
}

@Component({
  standalone: true,
  imports: [Motion],
  template: `<div
    data-testid="el"
    udxMotion="parity-emphasis"
    [udxMotionStagger]="'normal'"
  ></div>`,
})
class TargetOnlyHost {}

@Component({
  standalone: true,
  imports: [Motion],
  template: `<div data-testid="el" udxLayout></div>`,
})
class BareLayoutHost {}

@Component({
  standalone: true,
  imports: [Motion],
  template: `<p data-testid="el" udxChange="shake" [udxChangeWatch]="errors()">
    text
  </p>`,
})
class WatchHost {
  readonly errors = signal(0);
}

@Component({
  standalone: true,
  imports: [Motion],
  template: `
    <div
      data-testid="with-states"
      udxMotion="parity-emphasis"
      [udxMotionStates]="states"
      [udxMotionState]="state()"
    ></div>
    <div
      data-testid="without-states"
      udxMotion="parity-emphasis"
      [udxMotionState]="state()"
    ></div>
  `,
})
class StateReplayHost {
  readonly states = { a: 'parity-lift', b: 'parity-dip' };
  readonly state = signal<string>('a');
}

@Component({
  standalone: true,
  imports: [Motion],
  template: `<div data-testid="el" udxMotion="parity-emphasis"></div>`,
})
class LegacyOnlyHost {}

// A hover on the element and a hover on a child of it: each has its own events, and the element relays only its own.
@Component({
  standalone: true,
  imports: [Motion],
  template: `
    <div
      data-testid="el"
      udxHover="parity-lift"
      (udxMotionStart)="starts.push($event)"
      (udxMotionEnd)="ends.push($event)"
    >
      <span data-testid="child" udxHover="parity-dip"></span>
    </div>
  `,
})
class EventsHost {
  readonly starts: MotionStartEvent[] = [];
  readonly ends: MotionEndEvent[] = [];
}

const waitFor = async (condition: () => boolean, timeout = 3000) => {
  const started = Date.now();
  while (!condition()) {
    if (Date.now() - started > timeout) throw new Error('condition not met');
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
};

/** Lets the cleanup of a removed element run: the directive releases what it holds once the element is gone. */
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/** Runs change detection and the effects of the render, as the browser does before it paints. */
function renderNow<T>(fixture: ComponentFixture<T>): void {
  fixture.detectChanges();
  TestBed.flushEffects();
}

/** The element of a host, found by its test id. */
function elementOf<T>(fixture: ComponentFixture<T>): HTMLElement {
  const element = fixture.nativeElement.querySelector(
    '[data-testid="el"]',
  ) as HTMLElement | null;
  if (!element) throw new Error('no element');
  return element;
}

/** Holds the pointer on the element once its hover has bound: the hover is active until the pointer leaves. */
async function holdHover(element: HTMLElement): Promise<void> {
  await waitFor(() => getBinding(element, 'hover') !== undefined);
  element.dispatchEvent(new Event('pointerenter'));
}

describe('Motion (Angular directive): one input per trigger, on the real core', () => {
  it('the core development checks are on in this file, so its reports reach it', () => {
    expect(isMotionDevelopment()).toBe(true);
  });
  describe('A1: each of the eleven triggers attaches, and detaches with the element', () => {
    const cases: [string, (host: TriggersHost) => void, string][] = [
      ['presence', (host) => host.presence.set('parity-rise'), 'presence'],
      [
        'change',
        (host) => host.change.set({ motion: 'parity-pulse', watch: 1 }),
        'change',
      ],
      ['inView', (host) => host.inView.set('parity-lift'), 'in-view'],
      ['hover', (host) => host.hover.set('parity-lift'), 'hover'],
      ['focus', (host) => host.focus.set('parity-lift'), 'focus'],
      ['press', (host) => host.press.set('parity-lift'), 'press'],
      ['scroll', (host) => host.scroll.set('parity-lift'), 'scroll'],
      ['pointer', (host) => host.pointer.set('parity-lift'), 'pointer'],
      [
        'loop',
        (host) => host.loop.set({ motion: 'parity-lift', paused: false }),
        'loop',
      ],
      ['layout', (host) => host.layout.set(true), 'layout'],
      [
        'states',
        (host) => {
          host.states.set({ open: 'parity-lift' });
          host.state.set('open');
        },
        'state-open',
      ],
    ];

    it.each(cases)('%s', async (_, configure, name) => {
      const fixture = TestBed.createComponent(TriggersHost);
      configure(fixture.componentInstance);
      renderNow(fixture);
      const element = elementOf(fixture);
      const attachments = attachmentsOf(element);
      expect(attachments).toHaveLength(1);
      expect(triggerNamesOf(attachments[0])).toEqual([name]);

      fixture.componentInstance.shown.set(false);
      renderNow(fixture);
      await settle();
      expect(element.isConnected).toBe(false);
      expect(attachmentsOf(element)).toHaveLength(0);
    });
  });

  it('A2: an input that changes updates in place: a held hover survives it', async () => {
    const fixture = TestBed.createComponent(TriggersHost);
    const host = fixture.componentInstance;
    host.hover.set('parity-lift');
    host.change.set({ motion: 'parity-pulse', watch: 1 });
    renderNow(fixture);
    const element = elementOf(fixture);
    await holdHover(element);
    const [attachment] = attachmentsOf(element);
    const hover = getBinding(element, 'hover');
    expect(hover?.active).toBe(true);

    host.change.set({ motion: 'parity-pulse', watch: 2 });
    renderNow(fixture);

    expect(attachmentsOf(element)[0]).toBe(attachment);
    expect(getBinding(element, 'hover')).toBe(hover);
    expect(hover?.active).toBe(true);
    fixture.destroy();
  });

  it('A7: watch, paused and state change alone, with no new attachment', async () => {
    const fixture = TestBed.createComponent(TriggersHost);
    const host = fixture.componentInstance;
    host.hover.set('parity-lift');
    host.change.set('parity-pulse');
    host.changeWatch.set(1);
    host.loop.set({ motion: 'parity-lift', paused: false });
    host.layout.set(true);
    host.layoutWatch.set(1);
    host.states.set({ a: 'parity-lift', b: 'parity-dip' });
    host.state.set('a');
    renderNow(fixture);
    const element = elementOf(fixture);
    await holdHover(element);
    await waitFor(() => getBinding(element, 'state-a') !== undefined);
    const [attachment] = attachmentsOf(element);
    const hover = getBinding(element, 'hover');
    const loop = getBinding(element, 'loop');
    expect(getBinding(element, 'change')?.handle ?? null).toBeNull();

    // The watch alone: the change replays.
    host.changeWatch.set(2);
    renderNow(fixture);
    expect(attachmentsOf(element)[0]).toBe(attachment);
    expect(getBinding(element, 'hover')).toBe(hover);
    expect(hover?.active).toBe(true);
    expect(getBinding(element, 'change')?.handle ?? null).not.toBeNull();

    // The paused alone: the core updates the loop in place, so its binding is kept. The pause itself is the core's, proved in its browser specs.
    host.loop.set({ motion: 'parity-lift', paused: true });
    renderNow(fixture);
    expect(attachmentsOf(element)[0]).toBe(attachment);
    expect(getBinding(element, 'loop')).toBe(loop);
    expect(getBinding(element, 'hover')).toBe(hover);
    host.loop.set({ motion: 'parity-lift', paused: false });
    renderNow(fixture);
    expect(getBinding(element, 'loop')).toBe(loop);

    // The layout watch alone.
    host.layoutWatch.set(2);
    renderNow(fixture);
    expect(attachmentsOf(element)[0]).toBe(attachment);
    expect(getBinding(element, 'hover')).toBe(hover);

    // The state alone: the app state moves, and nothing else changes.
    host.state.set('b');
    renderNow(fixture);
    expect(attachmentsOf(element)[0]).toBe(attachment);
    expect(getBinding(element, 'state-b')?.active).toBe(true);
    expect(getBinding(element, 'state-a')?.active).toBe(false);
    expect(getBinding(element, 'hover')).toBe(hover);
    expect(hover?.active).toBe(true);
    fixture.destroy();
  });

  it("A8: a hover drives one start and one end per transition, with the core's detail", async () => {
    const fixture = TestBed.createComponent(EventsHost);
    renderNow(fixture);
    const host = fixture.componentInstance;
    const element = elementOf(fixture);

    await holdHover(element);
    await waitFor(() => host.ends.length === 1);
    expect(host.starts).toHaveLength(1);
    expect(host.starts[0].detail).toMatchObject({
      trigger: 'hover',
      phase: 'enter',
    });
    expect(host.ends).toHaveLength(1);
    expect(host.ends[0].detail).toMatchObject({
      trigger: 'hover',
      phase: 'enter',
      outcome: 'finished',
    });

    // The pointer leaves: the return is a transition of its own, with one start and one end.
    element.dispatchEvent(new Event('pointerleave'));
    await waitFor(() => host.ends.length === 2);
    await settle();
    expect(host.starts.map((event) => event.detail.phase)).toEqual([
      'enter',
      'exit',
    ]);
    expect(host.ends.map((event) => event.detail.phase)).toEqual([
      'enter',
      'exit',
    ]);
    fixture.destroy();
  });

  it("A8: a child's events are the child's: the element relays none of them", async () => {
    const fixture = TestBed.createComponent(EventsHost);
    renderNow(fixture);
    const host = fixture.componentInstance;
    const child = fixture.nativeElement.querySelector(
      '[data-testid="child"]',
    ) as HTMLElement;
    // Listened to on the child itself, where the core dispatches them: they do not bubble.
    const childStarts: Event[] = [];
    const childEnds: Event[] = [];
    child.addEventListener('motion-start', (event) => childStarts.push(event));
    child.addEventListener('motion-end', (event) => childEnds.push(event));

    await holdHover(child);
    await waitFor(() => childEnds.length === 1);
    await settle();

    // The child's transition happened and the element's outputs stayed silent. A capture-phase listener on the element still receives
    // the child's events, so this fails if the directive relayed them that way.
    expect(childStarts).toHaveLength(1);
    expect(host.starts).toHaveLength(0);
    expect(host.ends).toHaveLength(0);
    fixture.destroy();
  });

  it('a value rebuilt with equal content keeps the attachment and a held hover', async () => {
    const fixture = TestBed.createComponent(TriggersHost);
    const host = fixture.componentInstance;
    host.hover.set('parity-lift');
    host.change.set({ motion: 'parity-pulse', watch: 1 });
    host.loop.set({ motion: 'parity-lift', paused: false });
    renderNow(fixture);
    const element = elementOf(fixture);
    await holdHover(element);
    const [attachment] = attachmentsOf(element);
    const hover = getBinding(element, 'hover');
    const change = getBinding(element, 'change');

    // New objects with the content they had: the core compares by content, so no trigger is attached again.
    host.change.set({ motion: 'parity-pulse', watch: 1 });
    host.loop.set({ motion: 'parity-lift', paused: false });
    renderNow(fixture);

    expect(attachmentsOf(element)[0]).toBe(attachment);
    expect(getBinding(element, 'hover')).toBe(hover);
    expect(hover?.active).toBe(true);
    expect(getBinding(element, 'change')).toBe(change);
    fixture.destroy();
  });

  it('a trigger given after the first render attaches with no entry, and the last one removed leaves no binding', () => {
    const fixture = TestBed.createComponent(TriggersHost);
    renderNow(fixture);
    const element = elementOf(fixture);
    expect(attachmentsOf(element)).toHaveLength(0);

    fixture.componentInstance.presence.set('parity-rise');
    renderNow(fixture);
    expect(attachmentsOf(element)).toHaveLength(1);
    // The element was painted before it had a trigger: its presence is at rest, and no entry is played.
    expect(getBinding(element, 'presence')).toBeDefined();
    expect(getBinding(element, 'presence')?.handle ?? null).toBeNull();

    fixture.componentInstance.presence.set(undefined);
    renderNow(fixture);
    expect(getBinding(element, 'presence')).toBeUndefined();
    fixture.destroy();
  });

  it('udxMotionStagger alone attaches nothing', () => {
    const fixture = TestBed.createComponent(TargetOnlyHost);
    renderNow(fixture);
    expect(attachmentsOf(elementOf(fixture))).toHaveLength(0);
  });

  it('udxLayout as a bare attribute is the layout trigger', () => {
    const fixture = TestBed.createComponent(BareLayoutHost);
    renderNow(fixture);
    const attachments = attachmentsOf(elementOf(fixture));
    expect(attachments).toHaveLength(1);
    expect(triggerNamesOf(attachments[0])).toEqual(['layout']);
    fixture.destroy();
  });

  it('udxChange="shake" with [udxChangeWatch] replays when the value changes, and not at the first render', () => {
    const fixture = TestBed.createComponent(WatchHost);
    renderNow(fixture);
    const element = elementOf(fixture);
    expect(getBinding(element, 'change')).toBeDefined();
    expect(getBinding(element, 'change')?.handle ?? null).toBeNull();

    fixture.componentInstance.errors.set(1);
    renderNow(fixture);
    expect(getBinding(element, 'change')?.handle ?? null).not.toBeNull();
    fixture.destroy();
  });

  it('with udxMotionStates a change of udxMotionState replays nothing; without, it replays the listed motion', () => {
    const fixture = TestBed.createComponent(StateReplayHost);
    renderNow(fixture);
    const withStates = fixture.nativeElement.querySelector(
      '[data-testid="with-states"]',
    ) as HTMLElement;
    const withoutStates = fixture.nativeElement.querySelector(
      '[data-testid="without-states"]',
    ) as HTMLElement;
    expect(getMotion(withStates, 'emphasis')?.handle ?? null).toBeNull();
    expect(getMotion(withoutStates, 'emphasis')?.handle ?? null).toBeNull();

    fixture.componentInstance.state.set('b');
    renderNow(fixture);
    expect(getMotion(withStates, 'emphasis')?.handle ?? null).toBeNull();
    expect(getMotion(withoutStates, 'emphasis')?.handle ?? null).not.toBeNull();
    fixture.destroy();
  });

  it('udxMotion alone binds as before and attaches nothing', () => {
    const fixture = TestBed.createComponent(LegacyOnlyHost);
    renderNow(fixture);
    const element = elementOf(fixture);
    expect(getMotion(element, 'emphasis')).toBeDefined();
    expect(attachmentsOf(element)).toHaveLength(0);
    fixture.destroy();
  });
});
