import { defineMotion } from '@udixio/motion';
import { Motion } from '@udixio/ui-react';
import '@udixio/motion/presets';

// The motion is defined by its keyframes; the hover trigger plays it.
defineMotion('lift', { keyframes: { scale: 1.04 } });

const CARD = [
  'grid h-24 w-40 place-items-center rounded-2xl',
  'bg-primary-container text-label-large',
  'text-on-primary-container',
].join(' ');

export function MotionHoverPressReact() {
  return (
    <Motion as="article" tabIndex={0} hover="lift" press="dip" className={CARD}>
      Hover me
    </Motion>
  );
}
