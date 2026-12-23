import { connectThemeAct } from './themeAct';
import './homeMotions';

/** How far down the screen the headline of a step starts to be read: there, the stage shows the step. */
const READING_LINE = 0.6;
/** A step on the other side is under the stage until the stage crosses: it does as soon as the headline comes in. */
const CROSSING_LINE = 0.92;
/** On a narrow screen the stage takes the bottom, and never crosses: the text is read above it. */
const COMPACT_LINE = 0.45;
const wide = window.matchMedia('(min-width: 64rem)');

/**
 * Keeps the stage of the home page (Journey.astro) on the step being read. The text scrolls as any page does, and the stage stays
 * beside it: a layer is shown whole as its step reaches the reading line, so a reader who stops finds the words and what they are
 * about, wherever that is.
 */
function connectJourney(frame: HTMLElement): () => void {
  const stage = frame.querySelector<HTMLElement>('[data-journey-stage]');
  const steps = [...frame.querySelectorAll<HTMLElement>('[data-journey-step]')];
  const layers = [
    ...frame.querySelectorAll<HTMLElement>('[data-journey-layer]'),
  ];
  let current = -1;
  let frameRequest = 0;

  const update = () => {
    frameRequest = 0;
    const reached = steps.findLastIndex((step, index) => {
      const crosses =
        step.dataset.journeySide !== steps[index - 1]?.dataset.journeySide;
      const wideLine = crosses ? CROSSING_LINE : READING_LINE;
      const line = wide.matches ? wideLine : COMPACT_LINE;
      const headline = step.querySelector('h1, h2') ?? step;
      return headline.getBoundingClientRect().top <= window.innerHeight * line;
    });
    const next = Math.max(0, reached);
    if (next === current) return;
    const forward = next > current;
    current = next;
    steps.forEach((step, index) =>
      step.toggleAttribute('data-current', index === current),
    );
    layers.forEach((layer, index) => {
      const enters = index === current;
      if (layer.hidden !== enters) return;
      layer.dataset.motionPresence =
        enters === forward ? 'home-from-below' : 'home-from-above';
      layer.hidden = !enters;
    });
    if (stage) stage.dataset.side = steps[current]?.dataset.journeySide ?? '';
  };
  const schedule = () => {
    frameRequest ||= requestAnimationFrame(update);
  };

  update();
  window.addEventListener('scroll', schedule, { passive: true });
  const observer = new ResizeObserver(schedule);
  observer.observe(frame);
  observer.observe(document.documentElement);
  const disconnectThemeAct = connectThemeAct(frame);
  return () => {
    disconnectThemeAct();
    observer.disconnect();
    window.removeEventListener('scroll', schedule);
    cancelAnimationFrame(frameRequest);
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
