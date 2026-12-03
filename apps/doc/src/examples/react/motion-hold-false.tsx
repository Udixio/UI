import { defineMotion } from '@udixio/motion';
import { Motion } from '@udixio/ui-react';
import '@udixio/motion/presets';

// A wiggle that ends where it starts.
defineMotion('wiggle', {
  keyframes: [{ rotate: 0 }, { rotate: -4 }, { rotate: 4 }, { rotate: 0 }],
  timing: {
    duration: 'duration.short4',
    easing: 'easing.standard',
  },
});

const CARD = [
  'grid h-24 w-40 place-items-center rounded-2xl',
  'bg-primary-container text-label-large',
  'text-on-primary-container',
].join(' ');

export function MotionHoldFalseReact() {
  // hold false plays the wiggle once per hover.
  return (
    <Motion
      as="article"
      tabIndex={0}
      hover={{ motion: 'wiggle', hold: false }}
      className={CARD}
    >
      Hover me
    </Motion>
  );
}
