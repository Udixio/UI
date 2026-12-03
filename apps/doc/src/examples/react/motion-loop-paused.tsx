import { useState } from 'react';
import { Button, Motion } from '@udixio/ui-react';
import '@udixio/motion/presets';

export function MotionLoopPausedReact() {
  const [paused, setPaused] = useState(false);

  return (
    <div className="flex flex-col items-start gap-6">
      {/* The spinner turns on the preset spin, and the button holds it: paused states how the loop is held. */}
      <Motion
        as="span"
        looping={{ motion: 'spin', paused }}
        className="block h-10 w-10 rounded-full border-4 border-primary border-t-transparent"
      />
      <Button
        size="small"
        label={paused ? 'Play' : 'Pause'}
        onClick={() => setPaused((value) => !value)}
      />
    </div>
  );
}
