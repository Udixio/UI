import { defineMotion } from '@udixio/motion';
import { Button, Motion } from '@udixio/ui-react';
import '@udixio/motion/presets';

// A state: held while the focus lasts.
defineMotion('lift', { keyframes: { scale: 1.04 } });

const CARD = [
  'flex items-center gap-3 rounded-2xl',
  'bg-primary-container p-4',
].join(' ');

export function MotionFocusReact() {
  // within holds the lift while a button has the focus.
  return (
    <Motion
      as="div"
      role="group"
      aria-label="Actions"
      focus={{ motion: 'lift', within: true }}
      className={CARD}
    >
      <Button size="small" label="Previous" />
      <Button size="small" label="Next" />
    </Motion>
  );
}
