import { defineMotion } from '@udixio/motion';
import { Motion } from '@udixio/ui-react';

// The card turns as the pointer moves across it: its place along x plays the keyframes.
defineMotion('sway', {
  keyframes: [{ rotate: -8 }, { rotate: 8 }],
});

const CARD = [
  'grid h-24 w-64 place-items-center rounded-2xl',
  'bg-tertiary-container text-label-large',
  'text-on-tertiary-container',
].join(' ');

export function MotionPointerReact() {
  return (
    <Motion as="div" pointer={{ motion: 'sway', axis: 'x' }} className={CARD}>
      Move the pointer across
    </Motion>
  );
}
