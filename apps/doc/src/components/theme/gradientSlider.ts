import type { CSSProperties } from 'react';

/**
 * A Udixio Slider whose two tracks draw one gradient (the hue ramp, the chroma
 * ramp): each track paints it at the width of the whole slider, from its own
 * end, so the gradient runs on under the handle. The slider is the size
 * container the width is read from; the end dots are left out.
 */
export const GRADIENT_SLIDER_CLASSES = {
  slider: '@container select-none',
  activeTrack:
    'bg-(image:--gradient-slider-track) bg-size-[100cqw_100%] bg-left',
  inactiveTrack:
    'bg-(image:--gradient-slider-track) bg-size-[100cqw_100%] bg-right',
  handle: 'bg-on-surface',
  dot: 'hidden',
};

export const trackGradient = (gradient: string) =>
  ({ '--gradient-slider-track': gradient }) as CSSProperties;
