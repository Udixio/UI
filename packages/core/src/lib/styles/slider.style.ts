import {
  type ClassNameComponent,
  cx,
  defaultClassNames,
} from '../utils';
import { SliderInterface } from '../interfaces';

export const sliderConfig: ClassNameComponent<SliderInterface> = ({
  isChanging,
  disabled,
}) => ({
  slider: cx([
    // A finger drags the slider along it, and still scrolls or zooms the page (`createSliderPointerController`).
    'relative w-full h-11 flex items-center rounded gap-x-1.5 cursor-pointer min-w-32 touch-pan-y touch-pinch-zoom',
    { 'pointer-events-none opacity-[0.38] cursor-default': disabled },
  ]),
  // Forced colours repaint every background with the canvas: the filled parts take a system colour, which they keep, and the
  // rest of the track an outline.
  activeTrack: cx([
    'h-4 relative transition-[flex] duration-[calc(var(--udx-motion-spring-fast-effects-duration,150ms)*var(--udx-motion-scale,1))] ease-[var(--udx-motion-spring-fast-effects-easing,cubic-bezier(0.31,0.94,0.34,1))] motion-reduce:transition-none [[data-udx-slider-motion-reduce]_&]:transition-none bg-primary overflow-hidden rounded-s-full forced-colors:bg-[Highlight]',
  ]),
  inactiveTrack: cx([
    'h-4 relative transition-[flex] duration-[calc(var(--udx-motion-spring-fast-effects-duration,150ms)*var(--udx-motion-scale,1))] ease-[var(--udx-motion-spring-fast-effects-easing,cubic-bezier(0.31,0.94,0.34,1))] motion-reduce:transition-none [[data-udx-slider-motion-reduce]_&]:transition-none bg-primary-container rounded-e-full overflow-hidden forced-colors:outline-1 forced-colors:-outline-offset-1',
  ]),
  handle: cx([
    'transform relative transition-[width] duration-[calc(var(--udx-motion-spring-fast-effects-duration,150ms)*var(--udx-motion-scale,1))] ease-[var(--udx-motion-spring-fast-effects-easing,cubic-bezier(0.31,0.94,0.34,1))] motion-reduce:transition-none [[data-udx-slider-motion-reduce]_&]:transition-none bg-primary h-full rounded-full forced-colors:bg-[Highlight]',
    { 'w-0.5': isChanging, 'w-1': !isChanging },
  ]),
  // Shown/hidden by `createSliderIndicatorController` (core/dom) animating
  // the CSS `scale` property via `@udixio/motion`, not by a class here. The
  // static `-translate-x-1/2` centering lives on a separate, unanimated
  // wrapper around it. Keeping the animation itself in one shared controller
  // keeps it identical (one implementation) across all three adapters.
  // `pointer-events-none` always applies; this is a value tooltip, never a
  // click target.
  valueIndicator: cx([
    'select-none pointer-events-none bg-inverse-surface text-inverse-on-surface py-3 px-4 text-label-large rounded-full origin-bottom text-nowrap',
  ]),
  dot: cx([
    'h-1 w-1 absolute transform -translate-y-1/2 -translate-x-1/2 rtl:translate-x-1/2 top-1/2 rounded-full',
  ]),
});

export const sliderStyle = defaultClassNames<SliderInterface>(
  'slider',
  sliderConfig,
);
