import { useState } from 'react';
import { defineMotion } from '@udixio/motion';
// Imported with the page's own bundle, the engine binds the first card shown at once, so it plays its entry.
import '@udixio/motion/engine';
import { Button, Motion, Presence } from '@udixio/ui-react';

// A free spring: its stiffness and damping ratio, in place of a token.
defineMotion('spring-in', {
  keyframes: [
    { scale: 0.6, opacity: 0 },
    { scale: 1, opacity: 1 },
  ],
  timing: { stiffness: 260, dampingRatio: 0.7 },
});

const CARD = [
  'grid h-24 w-40 place-items-center rounded-2xl',
  'bg-primary-container text-label-large',
  'text-on-primary-container',
].join(' ');

export function MotionSpringOwnReact() {
  const [shown, setShown] = useState(false);

  return (
    <div className="flex flex-col items-center gap-6">
      <Button
        size="small"
        label={shown ? 'Hide the card' : 'Show the card'}
        onClick={() => setShown(!shown)}
      />
      <Presence>
        {shown && (
          <Motion key="card" presence="spring-in" className={CARD}>
            Card
          </Motion>
        )}
      </Presence>
    </div>
  );
}
