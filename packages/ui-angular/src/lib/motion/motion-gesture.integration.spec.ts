import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { defineGesture, getGesture } from '@udixio/motion/gesture';
import { MotionGesture } from './motion-gesture';

// Nothing is mocked here: the gesture runs through the real binding.
defineGesture('ng-drag-real', {
  type: 'drag',
  bounds: 'none',
  alternative: 'arrows',
});
defineGesture('ng-dismiss-real', { type: 'swipe', alternative: 'action' });

@Component({
  standalone: true,
  imports: [MotionGesture],
  template: `<div data-testid="box" udxMotionGesture="ng-drag-real"></div>`,
})
class DragHost {}

/** Lets the DOM observers run: a MutationObserver reads a swapped box in a microtask, after the render. */
const settle = () => new Promise<void>((resolve) => setTimeout(resolve));

/** A host declared with no box: the gesture moves the element it renders inside, which an `@if` swaps. */
@Component({
  standalone: true,
  imports: [MotionGesture],
  template: `
    <div
      data-testid="host"
      data-motion-box="child"
      udxMotionGesture="ng-drag-real"
    >
      @if (swapped) {
        <section data-testid="box"></section>
      } @else {
        <div data-testid="box"></div>
      }
    </div>
  `,
})
class BoxSwapDragHost {
  swapped = false;
}

/** A list of two swipeable rows, and a button outside it that a swipe of the first row sends focus to. */
@Component({
  standalone: true,
  imports: [MotionGesture],
  template: `
    <button data-testid="elsewhere" #elsewhere type="button">Elsewhere</button>
    <ul>
      <li
        data-testid="row"
        tabindex="0"
        udxMotionGesture="ng-dismiss-real"
        [udxMotionRestoreFocus]="elsewhere"
      >
        One
      </li>
      <li data-testid="next" tabindex="0" udxMotionGesture="ng-dismiss-real">
        Two
      </li>
    </ul>
  `,
})
class SwipeFocusHost {}

/** A key pressed on an element, as the browser delivers it. */
function key(el: Element, value: string): void {
  el.dispatchEvent(
    new KeyboardEvent('keydown', {
      key: value,
      bubbles: true,
      cancelable: true,
    }),
  );
}

/** A pointer event of `type` at `x` on an element. jsdom has no PointerEvent, so a MouseEvent carries the pointer fields. */
function pointer(
  el: Element,
  type: 'pointerdown' | 'pointermove' | 'pointerup',
  x: number,
): void {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: x,
    clientY: 0,
    button: 0,
  });
  Object.defineProperties(event, {
    pointerId: { value: 1 },
    isPrimary: { value: true },
  });
  el.dispatchEvent(event);
}

describe('MotionGesture (Angular directive, real binding)', () => {
  it('follows a synthetic pointer drag with its host, and holds the offset of the pointer', () => {
    const fixture = TestBed.createComponent(DragHost);
    fixture.detectChanges();
    const box = fixture.nativeElement.querySelector(
      '[data-testid="box"]',
    ) as HTMLElement;
    expect(
      fixture.debugElement.query(By.directive(MotionGesture)),
    ).toBeDefined();

    pointer(box, 'pointerdown', 10);
    pointer(box, 'pointermove', 60);

    expect(getGesture(box)?.offset).toEqual({ x: 50, y: 0 });
    pointer(box, 'pointerup', 60);
    fixture.destroy();
  });

  it('drags the new box once the root of an element with no box is swapped', async () => {
    const fixture = TestBed.createComponent(BoxSwapDragHost);
    fixture.detectChanges();
    fixture.componentInstance.swapped = true;
    fixture.detectChanges();
    await settle();
    const box = fixture.nativeElement.querySelector(
      '[data-testid="box"]',
    ) as HTMLElement;

    pointer(box, 'pointerdown', 10);
    pointer(box, 'pointermove', 60);

    expect(getGesture(box)?.offset).toEqual({ x: 50, y: 0 });
    pointer(box, 'pointerup', 60);
    fixture.destroy();
  });

  it('a swipe that flies out with focus inside sends focus to the restoreFocus the gesture was given', () => {
    const fixture = TestBed.createComponent(SwipeFocusHost);
    fixture.detectChanges();
    const row = fixture.nativeElement.querySelector(
      '[data-testid="row"]',
    ) as HTMLElement;
    const elsewhere = fixture.nativeElement.querySelector(
      '[data-testid="elsewhere"]',
    ) as HTMLElement;
    const next = fixture.nativeElement.querySelector(
      '[data-testid="next"]',
    ) as HTMLElement;

    row.focus();
    key(row, 'Delete');

    expect(document.activeElement).toBe(elsewhere);
    expect(document.activeElement).not.toBe(next);
    fixture.destroy();
  });
});
