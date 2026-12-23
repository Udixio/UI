import { resolveInlineKey } from './direction.js';

export interface CarouselKeyboardControllerOptions {
  /** The region of the carousel. */
  root: HTMLElement;
  /** The slides, in order. A slide that is out of the carousel is not displayed. */
  slides: () => readonly (HTMLElement | null | undefined)[];
  /** The slide that the keys start from while the focus is on the region itself. */
  currentIndex: () => number;
  /** Scrolls the carousel to a slide. */
  center: (index: number) => void;
}

/**
 * Moves the focus among the slides with the horizontal arrows, Home and End, and centers the focused one. Only the keys pressed on a
 * slide are handled: those of a control inside a slide are left to it.
 */
export function createCarouselKeyboardController({
  root,
  slides,
  currentIndex,
  center,
}: CarouselKeyboardControllerOptions): { destroy(): void } {
  let pending: MutationObserver | undefined;
  const stopWaiting = () => {
    pending?.disconnect();
    pending = undefined;
  };

  /** Focuses a slide at once, or as soon as the scroll displays it. */
  const focusSlide = (slide: HTMLElement) => {
    stopWaiting();
    if (slide.style.display !== 'none') {
      slide.focus({ preventScroll: true });
      return;
    }
    pending = new MutationObserver(() => {
      if (slide.style.display === 'none') return;
      stopWaiting();
      slide.focus({ preventScroll: true });
    });
    pending.observe(slide, { attributes: true, attributeFilter: ['style'] });
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    const all = slides();
    const focused = all.indexOf(event.target as HTMLElement);
    if (all.length === 0 || (focused < 0 && event.target !== root)) return;
    const index = focused < 0 ? currentIndex() : focused;
    let next: number;
    switch (resolveInlineKey(event.key, root)) {
      case 'ArrowLeft':
        next = Math.max(0, index - 1);
        break;
      case 'ArrowRight':
        next = Math.min(all.length - 1, index + 1);
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = all.length - 1;
        break;
      case 'Enter':
      case ' ':
        next = index;
        break;
      default:
        return;
    }
    event.preventDefault();
    center(next);
    const slide = all[next];
    if (slide) focusSlide(slide);
  };
  // The focus went elsewhere by itself: the slide that was waited for must not take it back.
  const handleFocusIn = () => stopWaiting();

  root.addEventListener('keydown', handleKeyDown);
  root.ownerDocument.addEventListener('focusin', handleFocusIn);
  return {
    destroy() {
      stopWaiting();
      root.removeEventListener('keydown', handleKeyDown);
      root.ownerDocument.removeEventListener('focusin', handleFocusIn);
    },
  };
}
