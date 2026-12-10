import { Component, PLATFORM_ID, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
  attachmentsOf,
  claimsOf,
  defineMotion,
  defineTrigger,
  getBinding,
  isMotionDevelopment,
  triggerNamesOf,
  type MotionEndEvent,
  type MotionStartEvent,
} from '@udixio/motion';
import { Button } from '../button/button';
import { Card } from '../card/card';
import { Chip } from '../chip/chip';
import { IconButton } from '../icon-button/icon-button';
import { TextField } from '../text-field/text-field';
import { Motion } from './motion';

// A trigger whose watch throws at its start: the failure that the core contains (ruling 16).
defineTrigger('parity-broken', {
  contract: 'state',
  watch: () => {
    throw new Error('the trigger failed to start');
  },
});

// The motions run through the real core binding, and nothing is mocked. jsdom has no Web Animations API, so what this file proves is the
// wiring of the directive to the core: the attachments, their bindings and the events. The playing of a motion is the core's own tests.
defineMotion('parity-lift', { keyframes: { scale: 1.04 } });
defineMotion('parity-dip', { keyframes: { scale: 0.96 } });
defineMotion('parity-rise', { keyframes: [{ opacity: 0 }, { opacity: 1 }] });
defineMotion('shake', {
  keyframes: [{ scale: 1 }, { scale: 1.02 }, { scale: 1 }],
});
defineMotion('parity-pulse', {
  keyframes: [{ scale: 1 }, { scale: 0.96 }, { scale: 1 }],
});

// The core reports what it cannot check in development, on the console. jsdom has no Web Animations API, so no play reaches its
// destination: its two reports of an outcome (`support-unknown`, `ends away from rest`) are the environment's, and the only ones this
// file allows. Any other report fails the test that made it. The checks stay on: a report of the core is a wiring bug to see.
const JSDOM_REPORTS = [
  /support-unknown/,
  /ends away from rest/,
  /cannot animate/,
];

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

// Angular runs a leave (`animate.leave`) only with animations on, as in a browser. TestBed turns them off by default, and then removes the
// element at once: so the exit of a removed element plays here, through the directive's own listener.
beforeEach(() => {
  TestBed.configureTestingModule({ animationsEnabled: true });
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
    [udxPresence]="none"
    [udxMotionStagger]="'normal'"
  ></div>`,
})
class TargetOnlyHost {
  // A presence with no motion: the directive is matched, and nothing attaches.
  readonly none = undefined;
}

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
      [udxMotionStates]="states"
      [udxMotionState]="state()"
    ></div>
    <div
      data-testid="without-states"
      [udxPresence]="none"
      [udxMotionState]="state()"
    ></div>
  `,
})
class StateReplayHost {
  readonly states = { a: 'parity-lift', b: 'parity-dip' };
  readonly state = signal<string>('a');
  // A presence with no motion: the directive is matched, and nothing attaches.
  readonly none = undefined;
}

@Component({
  standalone: true,
  imports: [Motion],
  template: `<div data-testid="el" [udxPresence]="none"></div>`,
})
class ManualPlayHost {
  // A presence with no motion: the directive is matched, and nothing attaches.
  readonly none = undefined;
}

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

// A presence set absent while its name waits: the element is shown, and its exit waits for the name (F-4).
@Component({
  standalone: true,
  imports: [Motion],
  template: `
    <div
      data-testid="el"
      udxPresence="parity-exit-later"
      [udxMotionPresent]="shown()"
      (udxMotionEnd)="ends.push($event)"
    ></div>
  `,
})
class PresentLaterHost {
  readonly shown = signal(true);
  readonly ends: MotionEndEvent[] = [];
}

// A state that names a motion not defined yet: the state asks it, and the core plays it once the name lands (F-5).
@Component({
  standalone: true,
  imports: [Motion],
  template: `
    <div
      data-testid="el"
      [udxMotionStates]="states"
      [udxMotionState]="state()"
      (udxMotionStart)="starts.push($event)"
    ></div>
  `,
})
class StatesLaterHost {
  readonly states = { open: 'parity-state-later' };
  readonly state = signal<string>('closed');
  readonly starts: MotionStartEvent[] = [];
}

/** The Motion directive of a host's element. */
function motionOf<T>(fixture: ComponentFixture<T>): Motion {
  return fixture.debugElement.query(By.directive(Motion)).injector.get(Motion);
}

// A server render: a present element, and an absent one, which the server marks and hides.
@Component({
  standalone: true,
  imports: [Motion],
  template: `
    <div data-testid="present" udxPresence="parity-rise"></div>
    <div
      data-testid="absent"
      udxPresence="parity-rise"
      [udxMotionPresent]="false"
    ></div>
  `,
})
class ServerHost {}

// A node the template keeps in the DOM: `[udxMotionPresent]` hides it, and its exit plays first.
@Component({
  standalone: true,
  imports: [Motion],
  template: `
    <div
      data-testid="el"
      udxPresence="parity-rise"
      [udxMotionPresent]="shown()"
      (udxMotionStart)="starts.push($event)"
      (udxMotionEnd)="ends.push($event)"
    ></div>
  `,
})
class PresentFlagHost {
  readonly shown = signal(false);
  readonly starts: MotionStartEvent[] = [];
  readonly ends: MotionEndEvent[] = [];
}

// Content painted before it was attached, marked at rest as the server marks it, and an element an `@if` opens later.
@Component({
  standalone: true,
  imports: [Motion],
  template: `
    <div
      data-testid="painted"
      data-motion-phase="rest"
      udxPresence="parity-rise"
      (udxMotionStart)="paintedStarts.push($event)"
    ></div>
    @if (open()) {
      <div
        data-testid="late"
        udxPresence="parity-rise"
        (udxMotionStart)="lateStarts.push($event)"
      ></div>
    }
  `,
})
class PaintedHost {
  readonly open = signal(false);
  readonly paintedStarts: MotionStartEvent[] = [];
  readonly lateStarts: MotionStartEvent[] = [];
}

// A real click on a `udx-button` shows the element.
@Component({
  standalone: true,
  imports: [Button, Motion],
  template: `
    <udx-button (click)="open.set(true)">Open</udx-button>
    @if (open()) {
      <div
        data-testid="el"
        udxPresence="parity-rise"
        (udxMotionStart)="starts.push($event)"
      ></div>
    }
  `,
})
class ClickHost {
  readonly open = signal(false);
  readonly starts: MotionStartEvent[] = [];
}

// A change trigger: each change of the watched value replays its motion.
@Component({
  standalone: true,
  imports: [Motion],
  template: `
    <div
      data-testid="el"
      udxChange="shake"
      [udxChangeWatch]="value()"
      (udxMotionStart)="starts.push($event)"
    ></div>
  `,
})
class ChangeHost {
  readonly value = signal(0);
  readonly starts: MotionStartEvent[] = [];
}

// A presence on a Udixio card: the host carries the state, and the root the claims.
@Component({
  standalone: true,
  imports: [Card, Motion],
  template: `
    <udx-card
      udxPresence="parity-rise"
      [udxMotionPresent]="shown()"
      (udxMotionStart)="starts.push($event)"
      (udxMotionEnd)="ends.push($event)"
      >Body</udx-card
    >
  `,
})
class CardPresenceHost {
  readonly shown = signal(true);
  readonly starts: MotionStartEvent[] = [];
  readonly ends: MotionEndEvent[] = [];
}

// Focus inside the element when its exit starts goes to the presence's restoreFocus: the origin button.
@Component({
  standalone: true,
  imports: [Motion],
  template: `
    <button #origin data-testid="origin" type="button">Origin</button>
    <div
      data-testid="el"
      [udxPresence]="{ enter: 'parity-rise', restoreFocus: origin }"
      [udxMotionPresent]="shown()"
    >
      <input data-testid="field" />
    </div>
  `,
})
class RestoreFocusHost {
  readonly shown = signal(true);
}

// A presence in an `@if`: removed, it leaves after its exit.
@Component({
  standalone: true,
  imports: [Motion],
  template: `
    @if (shown()) {
      <div data-testid="el" udxPresence="parity-rise"></div>
    }
  `,
})
class PresenceLeaveHost {
  readonly shown = signal(true);
}

// An element with no presence, in an `@if`: removed, it leaves at once.
@Component({
  standalone: true,
  imports: [Motion],
  template: `
    @if (shown()) {
      <div data-testid="el" udxPress="parity-dip"></div>
    }
  `,
})
class PressLeaveHost {
  readonly shown = signal(true);
}

/**
 * The motion events the core dispatches on an element, each with whether the element is still in the DOM when it fires: they outlive
 * the directive that bound them, and the exit of a removed element is read on the element itself.
 */
function recordMotionEvents(
  element: HTMLElement,
): { event: CustomEvent; connected: boolean }[] {
  const events: { event: CustomEvent; connected: boolean }[] = [];
  for (const type of ['motion-start', 'motion-end']) {
    element.addEventListener(type, (event) =>
      events.push({
        event: event as CustomEvent,
        connected: element.isConnected,
      }),
    );
  }
  return events;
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

  describe('A3: an element removed plays its exit before it leaves; coming back cancels it', () => {
    it('removed, the element stays until its exit has played, then leaves', async () => {
      const fixture = TestBed.createComponent(TriggersHost);
      const host = fixture.componentInstance;
      host.presence.set('parity-rise');
      renderNow(fixture);
      const element = elementOf(fixture);
      await waitFor(() => element.getAttribute('data-motion-phase') === 'rest');
      const events = recordMotionEvents(element);

      host.shown.set(false);
      renderNow(fixture);
      expect(element.isConnected).toBe(true);
      await waitFor(() => !element.isConnected);
      // The exit started, and ended, on the element before it left: the element was still connected when each event fired.
      expect(
        events.map(({ event, connected }) => [
          event.type,
          event.detail.phase,
          event.detail.trigger,
          connected,
        ]),
      ).toEqual([
        ['motion-start', 'exit', 'presence', true],
        ['motion-end', 'exit', 'presence', true],
      ]);
      fixture.destroy();
    });

    it('brought back during the exit, one element is left at the end, not inert, at rest', async () => {
      const fixture = TestBed.createComponent(TriggersHost);
      const host = fixture.componentInstance;
      host.presence.set('parity-rise');
      renderNow(fixture);
      const element = elementOf(fixture);
      await waitFor(() => element.getAttribute('data-motion-phase') === 'rest');

      host.shown.set(false);
      renderNow(fixture);
      expect(element.isConnected).toBe(true);
      host.shown.set(true);
      renderNow(fixture);

      const shown = fixture.nativeElement.querySelectorAll(
        '[data-testid="el"]',
      ) as NodeListOf<HTMLElement>;
      expect(shown).toHaveLength(1);
      expect(shown[0]).not.toBe(element);
      await waitFor(
        () => shown[0].getAttribute('data-motion-phase') === 'rest',
      );
      expect(shown[0].hasAttribute('inert')).toBe(false);
      expect(element.isConnected).toBe(false);
      // The attachment of the cut exit is released once its leave settles; the element that came back has its own, and only one.
      await waitFor(() => attachmentsOf(element).length === 0);
      expect(attachmentsOf(shown[0])).toHaveLength(1);
      fixture.destroy();
    });
  });

  describe('A4: present with hidden: hidden on the server, shown with its entry', () => {
    it('on the server a present element is marked at rest, an absent one is hidden, and nothing is attached', () => {
      TestBed.configureTestingModule({
        providers: [{ provide: PLATFORM_ID, useValue: 'server' }],
      });
      const fixture = TestBed.createComponent(ServerHost);
      renderNow(fixture);
      const root = fixture.nativeElement as HTMLElement;
      const present = root.querySelector(
        '[data-testid="present"]',
      ) as HTMLElement;
      const absent = root.querySelector(
        '[data-testid="absent"]',
      ) as HTMLElement;
      expect(present.getAttribute('data-motion-phase')).toBe('rest');
      expect(present.hasAttribute('hidden')).toBe(false);
      expect(absent.hasAttribute('hidden')).toBe(true);
      expect(absent.hasAttribute('data-motion-phase')).toBe(false);
      expect(
        [present, absent].map((element) => attachmentsOf(element)),
      ).toEqual([[], []]);
      fixture.destroy();
    });

    it('absent at its first render it is hidden; shown, it loses hidden and enters; absent again, it is hidden once its exit has ended', async () => {
      const fixture = TestBed.createComponent(PresentFlagHost);
      renderNow(fixture);
      const host = fixture.componentInstance;
      const element = elementOf(fixture);
      expect(element.hasAttribute('hidden')).toBe(true);

      host.shown.set(true);
      renderNow(fixture);
      expect(element.hasAttribute('hidden')).toBe(false);
      expect(host.starts.at(-1)?.detail).toMatchObject({
        trigger: 'presence',
        phase: 'enter',
      });
      await waitFor(() => element.getAttribute('data-motion-phase') === 'rest');

      host.shown.set(false);
      renderNow(fixture);
      expect(element.hasAttribute('hidden')).toBe(true);
      expect(host.starts.at(-1)?.detail).toMatchObject({
        trigger: 'presence',
        phase: 'exit',
      });
      await waitFor(() =>
        host.ends.some((event) => event.detail.phase === 'exit'),
      );
      expect(element.isConnected).toBe(true);
      expect(element.hasAttribute('hidden')).toBe(true);
      fixture.destroy();
    });
  });

  describe('A5: hydrated content plays no entry; an element inserted later plays it', () => {
    it('the painted element dispatches no motion-start, and an @if opened later dispatches enter', async () => {
      const fixture = TestBed.createComponent(PaintedHost);
      renderNow(fixture);
      const painted = fixture.nativeElement.querySelector(
        '[data-testid="painted"]',
      ) as HTMLElement;
      expect(attachmentsOf(painted)).toHaveLength(1);
      await settle();
      expect(fixture.componentInstance.paintedStarts).toEqual([]);

      fixture.componentInstance.open.set(true);
      renderNow(fixture);
      const late = fixture.nativeElement.querySelector(
        '[data-testid="late"]',
      ) as HTMLElement;
      expect(attachmentsOf(late)).toHaveLength(1);
      expect(fixture.componentInstance.lateStarts.at(-1)?.detail).toMatchObject(
        { trigger: 'presence', phase: 'enter' },
      );
      fixture.destroy();
    });
  });

  describe('A6: the first element shown by a click plays its entry', () => {
    it('the element a real click on udx-button shows has its presence binding and its motion-start before the click returns', () => {
      const fixture = TestBed.createComponent(ClickHost);
      renderNow(fixture);
      const button = fixture.nativeElement.querySelector(
        'udx-button button',
      ) as HTMLButtonElement;
      button.click();
      renderNow(fixture);
      const element = elementOf(fixture);
      expect(getBinding(element, 'presence')).toBeDefined();
      expect(fixture.componentInstance.starts.at(-1)?.detail).toMatchObject({
        trigger: 'presence',
        phase: 'enter',
      });
      fixture.destroy();
    });
  });

  describe('A9: the controls: play({ trigger }) and binding(trigger)', () => {
    it("play({ trigger: 'change' }) returns a handle and replays; binding('change') is the core's getBinding", () => {
      const fixture = TestBed.createComponent(ChangeHost);
      renderNow(fixture);
      const element = elementOf(fixture);
      const directive = motionOf(fixture);
      expect(directive.binding('change')).toBeDefined();
      expect(directive.binding('change')).toBe(getBinding(element, 'change'));
      const starts = fixture.componentInstance.starts;
      const before = starts.length;
      expect(directive.play({ trigger: 'change' })).toBeDefined();
      expect(starts).toHaveLength(before + 1);
      expect(starts.at(-1)?.detail).toMatchObject({ trigger: 'change' });
      fixture.destroy();
    });
  });

  describe('a motion whose name is not defined yet: what is asked is honoured once it is defined', () => {
    it('a presence set absent while its name waits: its exit plays when the name lands (F-4)', async () => {
      const fixture = TestBed.createComponent(PresentLaterHost);
      renderNow(fixture);
      const element = elementOf(fixture);
      const host = fixture.componentInstance;
      await settle();

      host.shown.set(false);
      renderNow(fixture);
      await settle();
      expect(element.isConnected).toBe(true);
      expect(host.ends).toHaveLength(0);

      defineMotion('parity-exit-later', {
        keyframes: [{ opacity: 1 }, { opacity: 0 }],
      });
      await waitFor(() => host.ends.length === 1);
      expect(host.ends[0].detail).toMatchObject({
        trigger: 'presence',
        phase: 'exit',
      });
      expect(getBinding(element, 'presence')?.active).toBe(false);
      fixture.destroy();
    });

    it('a play() asked before its name is defined plays once the motion is defined', async () => {
      const fixture = TestBed.createComponent(ManualPlayHost);
      renderNow(fixture);
      const element = elementOf(fixture);
      const directive = motionOf(fixture);
      const events = recordMotionEvents(element);

      // Two plays asked while the name waits: the second replaces the first, so the motion plays once (F-5).
      directive.play('parity-asked-later');
      directive.play('parity-asked-later');
      await settle();
      expect(events).toHaveLength(0);

      defineMotion('parity-asked-later', {
        keyframes: [{ opacity: 0.5 }, { opacity: 1 }],
      });
      await waitFor(() =>
        events.some(({ event }) => event.type === 'motion-start'),
      );
      await settle();
      expect(
        events.filter(({ event }) => event.type === 'motion-start'),
      ).toHaveLength(1);
      fixture.destroy();
    });

    it('a change of state asked while its name waits is honoured once the name lands, and a repeated wait plays once', async () => {
      const fixture = TestBed.createComponent(StatesLaterHost);
      renderNow(fixture);
      const host = fixture.componentInstance;

      // The state asks its motion twice while the name waits: the second ask replaces the first (F-5).
      host.state.set('open');
      renderNow(fixture);
      host.state.set('closed');
      renderNow(fixture);
      host.state.set('open');
      renderNow(fixture);
      await settle();
      expect(host.starts).toHaveLength(0);

      defineMotion('parity-state-later', {
        keyframes: [{ opacity: 0.5 }, { opacity: 1 }],
      });
      await waitFor(() => host.starts.length === 1);
      await settle();
      expect(host.starts).toHaveLength(1);
      expect(host.starts[0].detail).toMatchObject({
        trigger: 'state-open',
        phase: 'enter',
      });
      fixture.destroy();
    });
  });

  describe('A10: on a Udixio component: the host carries the state, the root the pixels', () => {
    it('absent, the host is hidden and inert while its exit plays, and the root holds the claims', async () => {
      const fixture = TestBed.createComponent(CardPresenceHost);
      renderNow(fixture);
      const host = fixture.nativeElement.querySelector(
        'udx-card',
      ) as HTMLElement;
      const root = host.firstElementChild as HTMLElement;
      await waitFor(() => host.getAttribute('data-motion-phase') === 'rest');
      expect(host.hasAttribute('hidden')).toBe(false);
      expect(host.hasAttribute('inert')).toBe(false);
      expect(root.hasAttribute('hidden')).toBe(false);

      fixture.componentInstance.shown.set(false);
      renderNow(fixture);
      expect(host.hasAttribute('hidden')).toBe(true);
      expect(host.hasAttribute('inert')).toBe(true);
      expect(host.getAttribute('data-motion-phase')).toBe('exit');
      expect(root.hasAttribute('hidden')).toBe(false);
      expect(root.hasAttribute('inert')).toBe(false);
      expect(claimsOf(host).claims()).toEqual([]);
      expect(claimsOf(root).claims().length).toBeGreaterThan(0);
      await waitFor(() =>
        fixture.componentInstance.ends.some(
          (event) => event.detail.phase === 'exit',
        ),
      );
      fixture.destroy();
    });
  });

  describe('the leave, the focus and the controls', () => {
    it('after the exit the element has no attachment, whether the directive is destroyed before or after the leave', async () => {
      const removed = TestBed.createComponent(PresenceLeaveHost);
      renderNow(removed);
      const leaving = elementOf(removed);
      await waitFor(() => leaving.getAttribute('data-motion-phase') === 'rest');
      removed.componentInstance.shown.set(false);
      renderNow(removed);
      await waitFor(() => !leaving.isConnected);
      await settle();
      expect(attachmentsOf(leaving)).toHaveLength(0);

      const destroyed = TestBed.createComponent(PresenceLeaveHost);
      renderNow(destroyed);
      const cut = elementOf(destroyed);
      await waitFor(() => cut.getAttribute('data-motion-phase') === 'rest');
      destroyed.componentInstance.shown.set(false);
      destroyed.destroy();
      await settle();
      expect(attachmentsOf(cut)).toHaveLength(0);
    });

    it('a leave with no presence completes at once', async () => {
      const fixture = TestBed.createComponent(PressLeaveHost);
      renderNow(fixture);
      const element = elementOf(fixture);
      fixture.componentInstance.shown.set(false);
      renderNow(fixture);
      await settle();
      expect(element.isConnected).toBe(false);
      fixture.destroy();
    });

    it("the presence's restoreFocus is where focus goes when its exit starts with focus inside", async () => {
      const fixture = TestBed.createComponent(RestoreFocusHost);
      renderNow(fixture);
      const origin = fixture.nativeElement.querySelector(
        '[data-testid="origin"]',
      ) as HTMLElement;
      const field = fixture.nativeElement.querySelector(
        '[data-testid="field"]',
      ) as HTMLElement;
      field.focus();
      expect(document.activeElement).toBe(field);
      fixture.componentInstance.shown.set(false);
      renderNow(fixture);
      expect(document.activeElement).toBe(origin);
      await settle();
      fixture.destroy();
    });

    it('play() with nothing to play plays nothing; play(motion) attaches an element with no trigger and plays it', () => {
      const fixture = TestBed.createComponent(ManualPlayHost);
      renderNow(fixture);
      const element = elementOf(fixture);
      const directive = motionOf(fixture);
      expect(directive.play()).toBeUndefined();
      expect(attachmentsOf(element)).toHaveLength(0);
      expect(directive.play('parity-lift')).toBeDefined();
      expect(attachmentsOf(element)).toHaveLength(1);
      fixture.destroy();
    });
  });

  describe('A11: A trigger that fails to start throws nothing; the others play', () => {
    it('a host whose defined trigger throws at its start attaches its hover, which plays, and the failure is reported once', async () => {
      const error = jest
        .spyOn(console, 'error')
        .mockImplementation(() => undefined);
      const fixture = TestBed.createComponent(TriggersHost);
      fixture.componentInstance.triggers.set({ 'parity-broken': 'parity-dip' });
      fixture.componentInstance.hover.set('parity-lift');
      renderNow(fixture);
      const element = elementOf(fixture);
      await holdHover(element);
      expect(attachmentsOf(element)).toHaveLength(1);
      expect(getBinding(element, 'parity-broken')).toBeUndefined();
      expect(getBinding(element, 'hover')?.active).toBe(true);
      expect(
        error.mock.calls.filter(([message]) =>
          String(message).includes('"parity-broken"'),
        ),
      ).toHaveLength(1);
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

  describe("A8: the start and end events reach the adapter's own listener, once", () => {
    it("a hover drives one start and one end per transition, with the core's detail", async () => {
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

    it("a child's events are the child's: the element relays none of them", async () => {
      const fixture = TestBed.createComponent(EventsHost);
      renderNow(fixture);
      const host = fixture.componentInstance;
      const child = fixture.nativeElement.querySelector(
        '[data-testid="child"]',
      ) as HTMLElement;
      // Listened to on the child itself, where the core dispatches them: they do not bubble.
      const childStarts: Event[] = [];
      const childEnds: Event[] = [];
      child.addEventListener('motion-start', (event) =>
        childStarts.push(event),
      );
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

  it('with udxMotionStates a state change moves the states, and without them a state binds nothing', () => {
    const fixture = TestBed.createComponent(StateReplayHost);
    renderNow(fixture);
    const withStates = fixture.nativeElement.querySelector(
      '[data-testid="with-states"]',
    ) as HTMLElement;
    const withoutStates = fixture.nativeElement.querySelector(
      '[data-testid="without-states"]',
    ) as HTMLElement;
    expect(getBinding(withStates, 'state-a')?.active).toBe(true);
    expect(attachmentsOf(withoutStates)).toHaveLength(0);

    fixture.componentInstance.state.set('b');
    renderNow(fixture);
    expect(getBinding(withStates, 'state-b')?.active).toBe(true);
    expect(getBinding(withStates, 'state-a')?.active).toBe(false);
    expect(attachmentsOf(withoutStates)).toHaveLength(0);
    fixture.destroy();
  });
});

describe('a bare loop: it attaches and plays, and a live paused change holds and plays it', () => {
  it('a bare loop attaches, and a live paused change keeps its binding and its attachment', async () => {
    const fixture = TestBed.createComponent(TriggersHost);
    const host = fixture.componentInstance;
    host.loop.set('parity-lift');
    renderNow(fixture);
    const element = elementOf(fixture);
    await waitFor(() => getBinding(element, 'loop') !== undefined);
    const [attachment] = attachmentsOf(element);
    const loop = getBinding(element, 'loop');
    expect(loop?.active).toBe(true);

    host.loop.set({ motion: 'parity-lift', paused: true });
    renderNow(fixture);
    expect(attachmentsOf(element)[0]).toBe(attachment);
    expect(getBinding(element, 'loop')).toBe(loop);
    expect(loop?.active).toBe(true);

    host.loop.set({ motion: 'parity-lift', paused: false });
    renderNow(fixture);
    expect(attachmentsOf(element)[0]).toBe(attachment);
    expect(getBinding(element, 'loop')).toBe(loop);
    fixture.destroy();
  });
});

// Behaviours of the presence, the layout, the split and the Udixio hosts, asserted on the new model.

defineMotion('parity-handover', {
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
});
defineMotion('parity-split-line', {
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
});

// A cover and its player that share the key 'album', swapped by an `@if`: the holder keeps its exit while it plays.
@Component({
  standalone: true,
  imports: [Motion],
  template: `
    @if (open()) {
      <div data-testid="el" udxLayout udxMotionShared="album"></div>
    } @else {
      <button
        data-testid="cover"
        type="button"
        udxLayout
        udxMotionShared="album"
        [udxPresence]="coverPresence()"
      ></button>
    }
  `,
})
class SharedSwapHost {
  readonly open = signal(false);
  readonly coverPresence = signal<string | undefined>(undefined);
}

@Component({
  standalone: true,
  imports: [Motion],
  template: `<div
    data-testid="el"
    udxPresence="parity-rise"
    udxMotionPresent="false"
  ></div>`,
})
class StaticAbsentPresenceHost {}

@Component({
  standalone: true,
  imports: [Motion],
  template: `<div data-testid="el" udxPresence="parity-rise" hidden></div>`,
})
class AuthorHiddenPresenceHost {}

@Component({
  standalone: true,
  imports: [Motion],
  template: `
    <button #origin data-testid="origin" type="button">Origin</button>
    <div
      data-testid="el"
      [udxPresence]="{ enter: 'parity-rise', restoreFocus: origin }"
      [udxMotionPresent]="shown()"
    >
      <input data-testid="field" />
    </div>
  `,
})
class PresenceRestoreFocusHost {
  readonly shown = signal(true);
}

@Component({
  standalone: true,
  imports: [Motion],
  template: `<div
    data-testid="el"
    udxLayout
    [udxMotionPresent]="shown()"
  ></div>`,
})
class LayoutPresentHost {
  readonly shown = signal(true);
}

@Component({
  standalone: true,
  imports: [Motion],
  template: `
    @if (shown()) {
      <div data-testid="el" udxLayout></div>
    }
  `,
})
class LayoutLeaveHost {
  readonly shown = signal(true);
}

@Component({
  standalone: true,
  imports: [Motion],
  template: `
    @if (shown()) {
      <p
        data-testid="lyric"
        udxChange="parity-split-line"
        [udxChangeWatch]="line()"
        [udxMotionSplit]="'words'"
      >
        {{ lines[line()] }}
      </p>
    }
  `,
})
class SplitChangeHost {
  readonly lines = [
    'Every word arrives in turn',
    'The light comes in slowly',
    'Let it settle',
  ];
  readonly line = signal(0);
  readonly shown = signal(true);
}

// The layout of a keyed element, whose key changes while it is attached.
@Component({
  standalone: true,
  imports: [Motion],
  template: `<div data-testid="el" udxLayout [udxMotionShared]="key()"></div>`,
})
class SharedKeyHost {
  readonly key = signal<string | undefined>('pic');
}

// A change replays its motion; the element's width is the one the render gave it.
@Component({
  standalone: true,
  imports: [Motion],
  template: `<div
    data-testid="el"
    udxChange="parity-pulse"
    [udxChangeWatch]="width()"
    [style.width.px]="width()"
    (udxMotionStart)="widths.push(widthAt($event))"
  ></div>`,
})
class ChangeWidthHost {
  readonly width = signal(100);
  readonly widths: string[] = [];
  widthAt(event: MotionStartEvent): string {
    return (event.target as HTMLElement).style.width;
  }
}

// A host declared with no box by its own data-motion-box, as a Udixio component declares it.
@Component({
  selector: 'parity-declared-box',
  standalone: true,
  host: { 'data-motion-box': 'child' },
  styles: [':host { display: contents; }'],
  template: `<button type="button">Go</button>`,
})
class DeclaredBox {}

@Component({
  standalone: true,
  imports: [DeclaredBox, Motion],
  template: `<parity-declared-box udxPresence="parity-rise" />`,
})
class DeclaredBoxHost {}

@Component({
  standalone: true,
  imports: [TextField, Motion],
  template: `<udx-text-field
    udxChange="parity-pulse"
    [udxChangeWatch]="0"
    label="Code"
  />`,
})
class TextFieldChangeHost {}

@Component({
  standalone: true,
  imports: [Button, Card, Chip, IconButton, TextField],
  template: `
    <udx-button label="Save" />
    <udx-card class="p-4">Body</udx-card>
    <udx-chip label="Tag" />
    <udx-icon-button icon="close" label="Close" />
    <udx-text-field label="Code" />
  `,
})
class ComponentsHost {}

@Component({
  standalone: true,
  imports: [Card, Motion],
  template: `<udx-card
    udxPresence="parity-rise"
    [udxMotionPresent]="open()"
    data-testid="card"
    >Weekly report</udx-card
  >`,
})
class CardPresentHost {
  readonly open = signal(true);
}

@Component({
  standalone: true,
  imports: [Card, Motion],
  template: `<udx-card udxPresence="parity-rise" [udxMotionPresent]="false"
    >Weekly report</udx-card
  >`,
})
class AbsentCardPresenceHost {}

@Component({
  standalone: true,
  imports: [Button, Motion],
  template: `<udx-button udxPress="parity-dip" label="Save" />`,
})
class ButtonPressHost {}

/** The class of a Udixio host, as Tailwind compiles it: display: contents, unless the host is hidden. */
const HOST_CLASS = '[&:not([hidden])]:contents';
const HOST_RULE =
  '.\\[\\&\\:not\\(\\[hidden\\]\\)\\]\\:contents:not([hidden]) { display: contents; }';

describe('the new model: presence, layout, split and the Udixio hosts', () => {
  it('a presence given enterOnAttach: false plays no entry when its element is attached', async () => {
    const fixture = TestBed.createComponent(TriggersHost);
    fixture.componentInstance.presence.set({
      enter: 'parity-rise',
      enterOnAttach: false,
    });
    renderNow(fixture);
    const element = elementOf(fixture);
    await settle();

    expect(fixture.componentInstance.starts).toEqual([]);
    expect(element.getAttribute('data-motion-phase')).toBe('rest');
    fixture.destroy();
  });

  it('a changed presence motion updates the attachment in place, and keeps its binding', () => {
    const fixture = TestBed.createComponent(TriggersHost);
    fixture.componentInstance.presence.set('parity-rise');
    renderNow(fixture);
    const element = elementOf(fixture);
    const [attachment] = attachmentsOf(element);
    const binding = getBinding(element, 'presence');

    fixture.componentInstance.presence.set('parity-dip');
    renderNow(fixture);

    expect(attachmentsOf(element)[0]).toBe(attachment);
    expect(getBinding(element, 'presence')).toBe(binding);
    fixture.destroy();
  });

  it('a static udxMotionPresent="false" hides the element at its first render', () => {
    const fixture = TestBed.createComponent(StaticAbsentPresenceHost);
    renderNow(fixture);
    const element = fixture.nativeElement.querySelector(
      '[data-testid="el"]',
    ) as HTMLElement;

    expect(element.hasAttribute('hidden')).toBe(true);
    expect(element.isConnected).toBe(true);
    fixture.destroy();
  });

  it("the presence's restoreFocus takes the focus back when the exit starts with focus inside", async () => {
    const fixture = TestBed.createComponent(PresenceRestoreFocusHost);
    renderNow(fixture);
    const origin = fixture.nativeElement.querySelector(
      '[data-testid="origin"]',
    ) as HTMLElement;
    const field = fixture.nativeElement.querySelector(
      '[data-testid="field"]',
    ) as HTMLElement;
    field.focus();
    expect(document.activeElement).toBe(field);

    fixture.componentInstance.shown.set(false);
    renderNow(fixture);

    expect(document.activeElement).toBe(origin);
    await settle();
    fixture.destroy();
  });

  it('shown again during its exit, the element keeps its attachment and does not bind again', () => {
    const fixture = TestBed.createComponent(PresentFlagHost);
    fixture.componentInstance.shown.set(true);
    renderNow(fixture);
    const element = elementOf(fixture);
    const [attachment] = attachmentsOf(element);
    const binding = getBinding(element, 'presence');

    fixture.componentInstance.shown.set(false);
    renderNow(fixture);
    fixture.componentInstance.shown.set(true);
    renderNow(fixture);

    expect(elementOf(fixture)).toBe(element);
    expect(element.hasAttribute('hidden')).toBe(false);
    expect(attachmentsOf(element)[0]).toBe(attachment);
    expect(getBinding(element, 'presence')).toBe(binding);
    fixture.destroy();
  });

  it('a bare hidden the author sets on a present element is left to the author', async () => {
    const fixture = TestBed.createComponent(AuthorHiddenPresenceHost);
    renderNow(fixture);
    const element = fixture.nativeElement.querySelector(
      '[data-testid="el"]',
    ) as HTMLElement;
    await settle();

    expect(element.hasAttribute('hidden')).toBe(true);
    fixture.destroy();
  });

  it('a layout that takes a udxMotionPresent value of false keeps its element connected, with no presence of its own', () => {
    const fixture = TestBed.createComponent(LayoutPresentHost);
    renderNow(fixture);
    const element = elementOf(fixture);

    fixture.componentInstance.shown.set(false);
    renderNow(fixture);

    expect(element.isConnected).toBe(true);
    expect(getBinding(element, 'presence')).toBeUndefined();
    fixture.destroy();
  });

  it('a layout with no presence completes its removal at once', async () => {
    const fixture = TestBed.createComponent(LayoutLeaveHost);
    renderNow(fixture);
    const element = elementOf(fixture);

    fixture.componentInstance.shown.set(false);
    renderNow(fixture);
    await settle();

    expect(element.isConnected).toBe(false);
    fixture.destroy();
  });

  it('a changed udxMotionShared is read by the attached layout: its attachment and its layout binding are kept', async () => {
    const fixture = TestBed.createComponent(SharedKeyHost);
    renderNow(fixture);
    const element = elementOf(fixture);
    await waitFor(() => getBinding(element, 'layout') !== undefined);
    const [attachment] = attachmentsOf(element);
    const binding = getBinding(element, 'layout');

    fixture.componentInstance.key.set('frame');
    renderNow(fixture);

    expect(attachmentsOf(element)[0]).toBe(attachment);
    expect(getBinding(element, 'layout')).toBe(binding);
    fixture.destroy();
  });

  it('a change replays after the render: the motion starts when the element already has its new width', () => {
    const fixture = TestBed.createComponent(ChangeWidthHost);
    renderNow(fixture);
    expect(fixture.componentInstance.widths).toEqual([]);

    fixture.componentInstance.width.set(300);
    renderNow(fixture);

    expect(fixture.componentInstance.widths).toEqual(['300px']);
    fixture.destroy();
  });

  it('a split on a change: each new line is cut into its words, and its accessible copy follows', async () => {
    const piecesOf = (element: HTMLElement) =>
      Array.from(
        element.querySelectorAll('[data-udx-piece]'),
        (piece) => piece.textContent,
      ).join(' ');
    const fixture = TestBed.createComponent(SplitChangeHost);
    renderNow(fixture);
    const lyric = fixture.nativeElement.querySelector(
      '[data-testid="lyric"]',
    ) as HTMLElement;
    const lines = fixture.componentInstance.lines;

    for (const line of [1, 2, 0]) {
      fixture.componentInstance.line.set(line);
      renderNow(fixture);
      await waitFor(() => piecesOf(lyric) === lines[line]);
      expect(
        lyric.querySelector('[data-udx-split-source]')?.textContent?.trim(),
      ).toBe(lines[line]);
      expect(lyric.querySelectorAll('[data-udx-split]')).toHaveLength(1);
    }
    fixture.destroy();
  });

  it('a presence on a component declared with no box binds the host, which gets no inline style', () => {
    const fixture = TestBed.createComponent(DeclaredBoxHost);
    renderNow(fixture);
    const host = fixture.nativeElement.querySelector(
      'parity-declared-box',
    ) as HTMLElement;

    expect(getBinding(host, 'presence')).toBeDefined();
    expect(host.style.display).toBe('');
    fixture.destroy();
  });

  it('a press on udx-button is attached to the button component host, and its trigger is press', async () => {
    const fixture = TestBed.createComponent(ButtonPressHost);
    renderNow(fixture);
    const host = fixture.nativeElement.querySelector(
      'udx-button',
    ) as HTMLElement;

    await waitFor(() => getBinding(host, 'press') !== undefined);
    expect(getBinding(host, 'press')).toBeDefined();
    expect(
      attachmentsOf(host).map((attachment) => triggerNamesOf(attachment)),
    ).toEqual([['press']]);
    fixture.destroy();
  });

  it('a change on udx-text-field binds the host, and not its input', () => {
    const fixture = TestBed.createComponent(TextFieldChangeHost);
    renderNow(fixture);
    const host = fixture.nativeElement.querySelector(
      'udx-text-field',
    ) as HTMLElement;

    expect(getBinding(host, 'change')).toBeDefined();
    expect(
      getBinding(host.querySelector('input') as HTMLElement, 'change'),
    ).toBeUndefined();
    fixture.destroy();
  });

  describe('the Udixio hosts: the state on the host, the pixels on the root', () => {
    let sheet: HTMLStyleElement;
    beforeEach(() => {
      // jest has no Tailwind: the rule the host class compiles to.
      sheet = document.createElement('style');
      sheet.textContent = HOST_RULE;
      document.head.append(sheet);
    });
    afterEach(() => sheet.remove());

    it('declares each Udixio host with no box by data-motion-box="child" and a class that yields to [hidden], not by an inline style', () => {
      const fixture = TestBed.createComponent(ComponentsHost);
      renderNow(fixture);
      const hosts = Array.from(
        (fixture.nativeElement as HTMLElement).children,
      ) as HTMLElement[];

      expect(hosts.map((host) => host.localName)).toEqual([
        'udx-button',
        'udx-card',
        'udx-chip',
        'udx-icon-button',
        'udx-text-field',
      ]);
      for (const host of hosts) {
        expect(host.getAttribute('data-motion-box')).toBe('child');
        expect(host.classList.contains(HOST_CLASS)).toBe(true);
        expect(host.style.display).toBe('');
        expect(getComputedStyle(host).display).toBe('contents');
        host.hidden = true;
        expect(getComputedStyle(host).display).toBe('none');
      }
      fixture.destroy();
    });

    it('[udxMotionPresent] on udx-card: hidden and inert on the host while its exit plays, displayed during it, then hidden; the root is not hidden', async () => {
      const fixture = TestBed.createComponent(CardPresentHost);
      renderNow(fixture);
      const host = fixture.nativeElement.querySelector(
        'udx-card',
      ) as HTMLElement;
      const card = host.firstElementChild as HTMLElement;

      fixture.componentInstance.open.set(false);
      renderNow(fixture);
      expect(host.hidden).toBe(true);
      expect(host.hasAttribute('inert')).toBe(true);
      expect(host.getAttribute('data-motion-phase')).toBe('exit');
      expect(card.hidden).toBe(false);
      expect(card.hasAttribute('inert')).toBe(false);
      expect(getComputedStyle(host).display).toBe('contents');
      await waitFor(() => getComputedStyle(host).display === 'none');
      fixture.destroy();
    });

    it('[udxMotionPresent]="false" from the first render on udx-card: the host is hidden and not displayed, the root is not hidden', () => {
      const fixture = TestBed.createComponent(AbsentCardPresenceHost);
      renderNow(fixture);
      const host = fixture.nativeElement.querySelector(
        'udx-card',
      ) as HTMLElement;
      const card = host.firstElementChild as HTMLElement;

      expect(host.hidden).toBe(true);
      expect(getComputedStyle(host).display).toBe('none');
      expect(card.hidden).toBe(false);
      fixture.destroy();
    });
  });

  it('a holder with an exit stays connected during its exit, then leaves, when a player takes its shared key', async () => {
    const fixture = TestBed.createComponent(SharedSwapHost);
    fixture.componentInstance.coverPresence.set('parity-handover');
    renderNow(fixture);
    const cover = fixture.nativeElement.querySelector(
      '[data-testid="cover"]',
    ) as HTMLElement;
    await waitFor(() => cover.getAttribute('data-motion-phase') === 'rest');

    fixture.componentInstance.open.set(true);
    renderNow(fixture);
    expect(cover.getAttribute('data-motion-phase')).toBe('exit');
    expect(cover.isConnected).toBe(true);
    await waitFor(() => !cover.isConnected);
    expect(attachmentsOf(cover)).toHaveLength(0);
    fixture.destroy();
  });
});

// An element with the udxMotion attribute alone: Motion has no source input, so no directive takes it.
@Component({
  standalone: true,
  imports: [Motion],
  template: `<div data-testid="el" udxMotion="fade"></div>`,
})
class BareAttributeHost {}

describe('Motion has no source, settled, paused or top restoreFocus input', () => {
  it('Motion has no settled, paused or restoreFocus member', () => {
    const fixture = TestBed.createComponent(TargetOnlyHost);
    fixture.detectChanges();
    const directive = fixture.debugElement
      .query(By.directive(Motion))
      .injector.get(Motion);
    // @ts-expect-error settled is not a member of Motion: it is presence's enterOnAttach
    expect(directive.settled).toBeUndefined();
    // @ts-expect-error paused is not a member of Motion: it is loop's paused
    expect(directive.paused).toBeUndefined();
    // @ts-expect-error restoreFocus is not a member of Motion: it is presence's restoreFocus
    expect(directive.restoreFocus).toBeUndefined();
    fixture.destroy();
  });

  it('an udxMotion attribute alone instantiates no Motion directive', () => {
    const fixture = TestBed.createComponent(BareAttributeHost);
    renderNow(fixture);
    expect(fixture.debugElement.query(By.directive(Motion))).toBeNull();
    expect(attachmentsOf(elementOf(fixture))).toHaveLength(0);
    fixture.destroy();
  });

  it('a state that is not a name of its states plays nothing', async () => {
    const fixture = TestBed.createComponent(TriggersHost);
    const host = fixture.componentInstance;
    host.states.set({ a: 'parity-lift', b: 'parity-dip' });
    host.state.set('missing');
    renderNow(fixture);
    const element = elementOf(fixture);
    await settle();
    expect(getBinding(element, 'state-missing')).toBeUndefined();
    expect(host.starts).toHaveLength(0);
    // The core reports the unknown name once, in development: the test expects that report, and only it.
    const unknown = reports.filter((report) =>
      report.includes('"missing" is not in states'),
    );
    expect(unknown).toHaveLength(1);
    reports.splice(
      0,
      reports.length,
      ...reports.filter((report) => !unknown.includes(report)),
    );
    fixture.destroy();
  });
});

describe('a presence that the core reads as a motion, not as options (spec §3.2)', () => {
  it('a presence given `{ repeat: 2 }` reaches the core as a motion: nothing plays, nothing throws, one report with /spec/repeat', async () => {
    // `repeat` is a field that a spec does not take: the presence reads as a motion, which the core refuses once, in development.
    // Read as options, the presence would be forwarded without `repeat`, and no report would come.
    const fixture = TestBed.createComponent(TriggersHost);
    fixture.componentInstance.presence.set({ repeat: 2 });
    renderNow(fixture);
    const element = elementOf(fixture);
    await settle();

    // Nothing plays: the presence binds with no motion, and the core reports the refusal once.
    expect(getBinding(element, 'presence')?.handle ?? null).toBeNull();
    // The refusal is the report of this test: the afterEach of the file fails on any other.
    const refusals = reports.filter((report) =>
      report.includes('/spec/repeat'),
    );
    expect(refusals).toHaveLength(1);
    reports.splice(
      0,
      reports.length,
      ...reports.filter((report) => !refusals.includes(report)),
    );
    fixture.destroy();
  });
});
