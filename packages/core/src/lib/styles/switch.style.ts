import { type ClassNameComponent, cx, defaultClassNames } from '../utils';
import { SwitchInterface } from '../interfaces';

const switchConfig: ClassNameComponent<SwitchInterface> = ({
  isChecked,
  disabled,
  inactiveIcon,
}) => ({
  switch: cx(
    // `translate` has no logical form: this sign turns the resting offset of the handle into one that follows the reading
    // direction. `:dir()` rather than the `rtl:` variant, which also matches a left-to-right part of a right-to-left page.
    '[--udx-switch-inline-sign:1] [&:dir(rtl)]:[--udx-switch-inline-sign:-1]',
    'group/switch relative inline-flex h-[32px] w-[52px] shrink-0 items-center rounded-full border-2',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary',
    disabled
      ? // `pointer-events-none` (not just the `disabled`/`aria-disabled` JS
        // gating in switch.behavior.ts) is required to suppress the state
        // layer's hover ripple: `.switch` is a `<div>`, which can never
        // match the CSS `:disabled` pseudo-class that `group-disabled/…`
        // relies on (that variant only ever matches real form controls), so
        // without this, a disabled switch is still fully `:hover`-able.
        'pointer-events-none cursor-default bg-on-surface/[0.12] border-transparent forced-colors:border-[GrayText]'
      : [
          'cursor-pointer',
          isChecked
            ? 'bg-primary border-primary forced-colors:bg-[Highlight]'
            : 'bg-surface-container border-outline',
        ],
  ),
  // A fixed 28px box (the handle's own largest, pressed size) at a fixed
  // `start-0`; the adapter applies the actual resting offset as an inline
  // `translate` (from `getSwitchHandleTranslate`), not as a `start`/`end`
  // class, so the thumb controller (switch.ts) has a single numeric
  // CSS property to animate between the two known resting offsets (see
  // switch.behavior.ts).
  handleContainer: cx('absolute start-0 size-7'),
  // Forced colours repaint every background with the canvas: the handle, which
  // is only a background, and the track of a switch that is on take a system
  // colour, which they keep.
  // Centered inside `handleContainer` independently of its own current size,
  // so `group-active/switch:size-7` (a pure `:active` pseudo-class effect,
  // with no JS state to recompute an offset from) grows the handle from a
  // fixed center point instead of shifting it -- growth from only a
  // `left`-anchored edge is not growth from the center.
  handle: cx(
    'absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 flex items-center justify-center rounded-full transition-[width,height] duration-[calc(var(--udx-motion-spring-fast-spatial-duration,350ms)*var(--udx-motion-scale,1))] ease-[var(--udx-motion-spring-fast-spatial-easing,cubic-bezier(0.42,1.67,0.21,0.9))] motion-reduce:transition-none [html[data-motion-policy=reduce]_&]:transition-none [[data-udx-switch-motion-reduce]_&]:transition-none',
    !isChecked && !inactiveIcon ? 'size-4' : 'size-6',
    !disabled && [
      'group-active/switch:size-7',
      isChecked
        ? 'bg-on-primary group-hover/switch:bg-primary-container forced-colors:!bg-[HighlightText]'
        : 'bg-outline group-hover/switch:bg-on-surface-variant forced-colors:!bg-[ButtonText]',
    ],
    disabled && 'bg-surface forced-colors:bg-[GrayText]',
  ),
  // Sized to the standard 40px Material touch/state-layer target, deliberately
  // larger than -- and decoupled from -- `handleContainer` (which stays sized
  // to `handle`), so it can overflow it and stay statically centered on the
  // handle regardless of `handleContainer`'s own (handle-driven) size.
  stateLayer: cx(
    'absolute left-1/2 top-1/2 size-10 -translate-x-1/2 -translate-y-1/2 rounded-full',
  ),
  icon: cx(
    'size-4',
    !disabled && [
      isChecked
        ? 'text-on-primary-container forced-colors:text-[Highlight]'
        : 'text-on-primary forced-colors:text-[Canvas]',
    ],
    disabled && 'text-on-surface/[0.38] forced-colors:text-[Canvas]',
  ),
});

export const switchStyle = defaultClassNames<SwitchInterface>(
  'switch',
  switchConfig,
);
