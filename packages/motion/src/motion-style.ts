import type { MotionElement } from './contract.js';

// The reduced-motion switches of an element, read from its computed style. A module of its own, so that the layout, the SVG
// morph and the bindings read them without the player.

/** `--udx-motion: none` on the element or inherited from an ancestor turns its motions off. */
export function motionDisabledIn(style: CSSStyleDeclaration): boolean {
  return style.getPropertyValue('--udx-motion').trim() === 'none';
}

/** `--udx-motion-layout: none` on the element or inherited from an ancestor turns its layout off: a layout bound while it holds binds nothing. */
export function layoutDisabledIn(style: CSSStyleDeclaration): boolean {
  return style.getPropertyValue('--udx-motion-layout').trim() === 'none';
}

/** `--udx-motion-scale` as the existing motions read it: the time factor of `timeScaleIn`, with no upper bound. */
export function motionScaleIn(style: CSSStyleDeclaration): number {
  return timeScaleIn(style);
}

/** `--udx-motion-scale` as a time factor: 0 and above, no upper bound; a negative value is 0, absent or non-numeric is 1. */
export function timeScaleIn(style: CSSStyleDeclaration): number {
  const value = Number.parseFloat(style.getPropertyValue('--udx-motion-scale'));
  return Number.isFinite(value) ? Math.max(0, value) : 1;
}

/** Whether the motions of an element are turned off: `--udx-motion: none` on it or on an ancestor, read from its window. */
export function motionDisabled(target: MotionElement): boolean {
  return motionDisabledIn(windowOf(target).getComputedStyle(target));
}

function windowOf(target: MotionElement): Window {
  return target.ownerDocument.defaultView ?? window;
}
