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
