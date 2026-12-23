import { JOURNEY_RESTS, JOURNEY_SCREENS } from './journeyBeats';
import { connectThemeAct } from './themeAct';
import './homeMotions';

/**
 * Drives the pinned scene of the home page (Journey.astro). `@udixio/motion` plays its motions on the document's scroll, over
 * ranges in px: this module measures the frame and writes each element's range from its beat, again whenever the layout changes. The
 * runtime follows the attribute, so nothing is reconnected.
 */
function connectJourney(frame: HTMLElement): () => void {
  const stage = frame.querySelector<HTMLElement>('[data-journey-stage]');
  if (!stage) return () => undefined;

  /** The scroll position where the stage is pinned, and the px of one screen of the timeline. */
  const measure = () => {
    const pinnedAt = parseFloat(getComputedStyle(stage).top) || 0;
    const top = frame.getBoundingClientRect().top + window.scrollY - pinnedAt;
    const travel = frame.offsetHeight - stage.offsetHeight;
    return { top, screen: travel / JOURNEY_SCREENS };
  };

  const layout = () => {
    const { top, screen } = measure();
    // Under reduced motion the scenes are laid out one under the other: there is nothing to play, and no travel.
    if (screen <= 0) return;
    for (const element of frame.querySelectorAll<HTMLElement>(
      '[data-journey-beat]',
    )) {
      const [from = 0, to = 0] = (element.dataset.journeyBeat ?? '')
        .split(' ')
        .map(Number);
      element.dataset.motionScrollRange = `${Math.round(top + from * screen)}px, ${Math.round(top + to * screen)}px`;
    }
  };

  // Every scene is in the page at once, most of them covered. When the keyboard reaches a control of a covered scene, the
  // page scrolls to where the scene is shown. A pointer only reaches what it sees: its focus is left alone.
  const reveal = (event: FocusEvent) => {
    const target = event.target as HTMLElement;
    if (!target.matches(':focus-visible')) return;
    const scene = target.closest<HTMLElement>('[data-journey-scene]')?.dataset
      .journeyScene;
    if (scene === undefined || !(scene in JOURNEY_RESTS)) return;
    const { top, screen } = measure();
    if (screen <= 0) return;
    const rest =
      top + JOURNEY_RESTS[scene as keyof typeof JOURNEY_RESTS] * screen;
    if (Math.abs(window.scrollY - rest) > screen * 0.25)
      window.scrollTo({ top: rest, behavior: 'instant' });
  };

  layout();
  const observer = new ResizeObserver(layout);
  observer.observe(frame);
  observer.observe(stage);
  observer.observe(document.documentElement);
  frame.addEventListener('focusin', reveal);
  const disconnectThemeAct = connectThemeAct(frame);
  return () => {
    disconnectThemeAct();
    observer.disconnect();
    frame.removeEventListener('focusin', reveal);
  };
}

let disconnect: (() => void) | undefined;
document.addEventListener('astro:page-load', () => {
  const frame = document.querySelector<HTMLElement>('[data-journey]');
  disconnect?.();
  disconnect = frame ? connectJourney(frame) : undefined;
});
document.addEventListener('astro:before-swap', () => {
  disconnect?.();
  disconnect = undefined;
});
