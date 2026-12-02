import { useState } from 'react';
import { defineMotion } from '@udixio/motion';
import { Button, Motion, Presence } from '@udixio/ui-react';

// An exit plays forward, from the first keyframe to the last.
defineMotion('fade-out', {
  keyframes: [{ opacity: 1 }, { opacity: 0 }],
});

const NOTE = [
  'grid h-24 w-40 place-items-center rounded-2xl',
  'bg-secondary-container text-label-large',
  'text-on-secondary-container',
].join(' ');

export function MotionPresenceExitReact() {
  const [shown, setShown] = useState(false);

  return (
    <div className="flex flex-col items-center gap-6">
      <Button
        size="small"
        label={shown ? 'Hide the note' : 'Show the note'}
        onClick={() => setShown(!shown)}
      />
      {/* The note appears at once; its exit fades it out when it is hidden. */}
      <Presence>
        {shown && (
          <Motion key="note" presence={{ exit: 'fade-out' }} className={NOTE}>
            Note
          </Motion>
        )}
      </Presence>
    </div>
  );
}
