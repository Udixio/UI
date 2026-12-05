import { Component, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { attachmentsOf, defineMotion } from '@udixio/motion';
import '@udixio/motion/presets';
import { Motion } from './motion';

// The shared hand-over of the layout trigger, through the real core binding and Angular's own leave (nothing is mocked). A holder
// with an exit stays connected while its exit plays, and leaves once it has played: the engine then hands its key over, as in React
// and Svelte. jsdom has no layout, so what this file proves is that order, through the public interface: the DOM and the attachments.
defineMotion('shared-handover-rise', {
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
});

// Angular runs a leave (`animate.leave`) only with animations on, as in a browser.
beforeEach(() => {
  TestBed.configureTestingModule({ animationsEnabled: true });
});

/** A cover and its player that share the key 'album', swapped by an `@if`, as in the doc example of a shared element. */
@Component({
  standalone: true,
  imports: [Motion],
  template: `
    @if (open()) {
      <div data-testid="player" udxLayout udxMotionShared="album"></div>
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

/** Runs change detection and the effects of the render, as the browser does before it paints. */
function renderNow<T>(fixture: ComponentFixture<T>): void {
  fixture.detectChanges();
  TestBed.flushEffects();
}

function byTestId<T>(fixture: ComponentFixture<T>, id: string): HTMLElement {
  const element = fixture.nativeElement.querySelector(
    `[data-testid="${id}"]`,
  ) as HTMLElement | null;
  if (!element) throw new Error(`no ${id}`);
  return element;
}

const waitFor = async (condition: () => boolean, timeout = 3000) => {
  const start = Date.now();
  while (!condition()) {
    if (Date.now() - start > timeout) throw new Error('timed out');
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
};

describe('Motion (Angular directive): the shared hand-over of an @if swap', () => {
  it('a holder with an exit stays connected during its exit (phase exit), then leaves', async () => {
    const fixture = TestBed.createComponent(SharedSwapHost);
    fixture.componentInstance.coverPresence.set('shared-handover-rise');
    renderNow(fixture);
    const cover = byTestId(fixture, 'cover');
    await waitFor(() => cover.getAttribute('data-motion-phase') === 'rest');

    fixture.componentInstance.open.set(true);
    fixture.detectChanges();
    // Its exit marks it leaving, which the engine reads as gone: the cover stays in the page while it plays.
    expect(cover.getAttribute('data-motion-phase')).toBe('exit');
    expect(cover.isConnected).toBe(true);
    await waitFor(() => !cover.isConnected);
    expect(attachmentsOf(cover)).toHaveLength(0);
    fixture.destroy();
  });
});
