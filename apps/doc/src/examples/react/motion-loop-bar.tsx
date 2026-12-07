import { defineMotion } from '@udixio/motion';
import { Motion } from '@udixio/ui-react';

// The track is w-72 (288 px): the bar starts
// and ends outside it, so the restart is not
// seen.
defineMotion('run-bar', {
  keyframes: [{ x: -80 }, { x: 288 }],
  timing: { duration: 1200, easing: 'easing.linear' },
});

export function MotionLoopBarReact() {
  return (
    <div
      className="h-2 w-72 overflow-hidden rounded-full
        bg-surface-container-high"
    >
      <Motion
        as="span"
        looping="run-bar"
        className="block h-2 w-20 rounded-full
          bg-primary"
      />
    </div>
  );
}
