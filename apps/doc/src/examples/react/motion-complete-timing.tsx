import { useState } from 'react';
import { defineMotion } from '@udixio/motion';
// Imported with the page's own bundle, the engine binds the first card shown at once, so it plays its entry.
import '@udixio/motion/engine';
import { Button, Motion, Presence } from '@udixio/ui-react';

// The keys of timingBy take their own timing; the others take timing.
defineMotion('card-enter', {
  keyframes: [
    { opacity: 0, y: 24 },
    { opacity: 1, y: 0 },
  ],
  timing: 'spring.default.spatial',
  timingBy: {
    opacity: { duration: 'duration.medium2', easing: 'easing.standard' },
  },
});

const CARD = [
  'grid h-24 w-40 place-items-center rounded-2xl',
  'bg-primary-container text-label-large',
  'text-on-primary-container',
].join(' ');

export function MotionCompleteTimingReact() {
  const [shown, setShown] = useState(false);

  return (
    <div className="flex flex-col items-center gap-6">
      <Button
        size="small"
        label={shown ? 'Hide the card' : 'Show the card'}
        onClick={() => setShown(!shown)}
      />
      {/* Presence keeps the card until its exit has played. */}
      <Presence>
        {shown && (
          <Motion key="card" presence="card-enter" className={CARD}>
            Card
          </Motion>
        )}
      </Presence>
    </div>
  );
}
