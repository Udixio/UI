import { defineMotion } from '@udixio/motion';
import { JOURNEY } from './journeyBeats';

/**
 * The motions of the home page. Most of them have no timing: the scroll plays them, forward and backward. Under reduced
 * motion none of them plays, and the page lays its scenes out one under the other (`motion-reduce:` classes).
 */

/** A moment of the pinned scene, as an offset of the traveller's own beat. */
const inTraveller = (screens: number) => screens / JOURNEY.traveller[1];

/**
 * The full stop is about 1 % of the screen's width, and has to cover the farthest corner. Each step multiplies the scale by about the
 * same amount, so that the disc seems to grow at one speed.
 */
defineMotion('home-flood', {
  keyframes: [
    { scale: 1, offset: 0 },
    { scale: 3, offset: 0.2 },
    { scale: 12, offset: 0.45 },
    { scale: 45, offset: 0.72 },
    { scale: 160, offset: 1 },
  ],
});

/** The panel: tilted in the first screen, straight on the left while the roles rise, then back on the right, where it stays. */
defineMotion('home-traveller', {
  keyframes: [
    { x: 0, y: '3svh', rotate: -6, scale: 1.08, offset: 0 },
    { x: '-50vw', y: 0, rotate: 0, scale: 1, offset: inTraveller(0.6) },
    { x: '-50vw', y: 0, rotate: 0, scale: 1, offset: inTraveller(1.45) },
    { x: 0, y: 0, rotate: 0, scale: 1, offset: inTraveller(1.73) },
    { x: 0, y: 0, rotate: 0, scale: 1, offset: 1 },
  ],
});

/** A phone has no room beside the panel: it waits under the words, sinks to show the roles, then rises to its place. */
defineMotion('home-traveller-compact', {
  keyframes: [
    { y: '20svh', rotate: -5, offset: 0 },
    { y: '25svh', rotate: 0, offset: inTraveller(0.6) },
    { y: '25svh', rotate: 0, offset: inTraveller(1.45) },
    { y: 0, rotate: 0, offset: inTraveller(1.73) },
    { y: 0, rotate: 0, offset: 1 },
  ],
});

/** The words of the roles come in once the disc is behind them, and leave before the panel comes back across them. */
defineMotion('home-copy', {
  keyframes: [
    { opacity: 0, y: 64, offset: 0 },
    { opacity: 1, y: 0, offset: 0.2 },
    { opacity: 1, y: 0, offset: 0.8 },
    { opacity: 0, y: -64, offset: 1 },
  ],
});

defineMotion('home-role', {
  keyframes: [{ y: '100%' }, { y: '0%' }],
});

/** The other mode comes in from the bottom of the stage and leaves by its top. */
defineMotion('home-mode-wipe', {
  keyframes: [
    { clipPath: 'inset(100% 0% 0% 0%)', offset: 0 },
    { clipPath: 'inset(0% 0% 0% 0%)', offset: 0.4 },
    { clipPath: 'inset(0% 0% 0% 0%)', offset: 0.62 },
    { clipPath: 'inset(0% 0% 100% 0%)', offset: 1 },
  ],
});

/** A step or a framework is uncovered in place: nothing in it moves, so a panel drawn at the same place seems to be the same one. */
defineMotion('home-uncover', {
  keyframes: [
    { clipPath: 'inset(100% 0% 0% 0% round 4rem 4rem 0rem 0rem)' },
    { clipPath: 'inset(0% 0% 0% 0% round 0rem 0rem 0rem 0rem)' },
  ],
});

/** The columns of the component wall pass each other as the page scrolls. */
defineMotion('home-drift-up', {
  keyframes: [{ y: '9%' }, { y: '-9%' }],
});
defineMotion('home-drift-down', {
  keyframes: [{ y: '-9%' }, { y: '9%' }],
});

/** A line wider than the screen, that the scroll draws across it. */
defineMotion('line', {
  keyframes: [{ x: '6%' }, { x: '-62%' }],
});

/** What a shape does under the pointer, then under the finger. */
defineMotion('swivel', { keyframes: { rotate: 40, scale: 1.08 } });
defineMotion('squash', { keyframes: { scale: 0.82 } });
