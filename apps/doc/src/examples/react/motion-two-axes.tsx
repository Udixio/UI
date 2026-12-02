import { useState } from 'react';
import { defineMotion } from '@udixio/motion';
// Imported with the page's own bundle, the engine binds the first card shown at once, so it plays its entry.
import '@udixio/motion/engine';
import { Button, Motion, Presence } from '@udixio/ui-react';

// The entry moves on x, the hover on y: both are translate, and each axis runs on its own.
defineMotion('enter-x', { keyframes: [{ x: -48 }, { x: 0 }] });
defineMotion('lift-y', { keyframes: { y: -6 } });

const CARD = [
  'grid h-24 w-40 place-items-center rounded-2xl',
  'bg-primary-container text-label-large',
  'text-on-primary-container',
].join(' ');

export function MotionTwoAxesReact() {
  const [shown, setShown] = useState(false);

  return (
    <div className="flex flex-col items-center gap-6">
      <Button
        size="small"
        label={shown ? 'Hide the card' : 'Show the card'}
        onClick={() => setShown(!shown)}
      />
      {/* The card enters on x; hovering it lifts it on y. */}
      <Presence>
        {shown && (
          <Motion
            key="card"
            as="article"
            tabIndex={0}
            presence={{ enter: 'enter-x' }}
            hover="lift-y"
            className={CARD}
          >
            Two axes
          </Motion>
        )}
      </Presence>
    </div>
  );
}
