import { useState } from 'react';
import { defineMotion } from '@udixio/motion';
// Imported with the page's own bundle, the engine binds the first card shown at once, so it plays its entry.
import '@udixio/motion/engine';
import { Button, Motion, Presence } from '@udixio/ui-react';

// Each keyframe's easing applies to the interval that follows it.
defineMotion('settle', {
  keyframes: [
    { opacity: 0, y: 32, easing: 'easing.standardAccelerate' },
    { opacity: 1, y: -8, offset: 0.7, easing: 'easing.standardDecelerate' },
    { opacity: 1, y: 0, offset: 1 },
  ],
  timing: { duration: 'duration.long2', easing: 'easing.standard' },
});

const CARD = [
  'grid h-24 w-40 place-items-center rounded-2xl',
  'bg-primary-container text-label-large',
  'text-on-primary-container',
].join(' ');

export function MotionCompleteKeyframesReact() {
  const [shown, setShown] = useState(false);

  return (
    <div className="flex flex-col items-center gap-6">
      <Button
        size="small"
        label={shown ? 'Hide the card' : 'Show the card'}
        onClick={() => setShown(!shown)}
      />
      {/* The card overshoots at 70 %, then settles at 100 %. */}
      <Presence>
        {shown && (
          <Motion key="card" presence="settle" className={CARD}>
            Card
          </Motion>
        )}
      </Presence>
    </div>
  );
}
