import { useState } from 'react';
import { defineMotion } from '@udixio/motion';
import { Button, Motion } from '@udixio/ui-react';

// A refusal shakes the sentence once, and the shake ends where it starts.
defineMotion('refuse', {
  keyframes: [{ x: 0 }, { x: -6 }, { x: 6 }, { x: -6 }, { x: 6 }, { x: 0 }],
  timing: { duration: 400, easing: 'easing.linear' },
});

export function MotionChangeReact() {
  const [refusals, setRefusals] = useState(0);

  return (
    <div className="flex flex-col items-start gap-4">
      {/* Each new count plays the shake; the first count plays nothing. */}
      <Motion
        as="p"
        change={{ motion: 'refuse', watch: refusals }}
        className="text-body-large text-on-surface"
      >
        Refused {refusals} {refusals === 1 ? 'time' : 'times'}
      </Motion>
      <Button
        size="small"
        label="Refuse"
        onClick={() => setRefusals((count) => count + 1)}
      />
    </div>
  );
}
