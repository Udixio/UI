import { useState } from 'react';
import { Button, Motion } from '@udixio/ui-react';
import '@udixio/motion/presets';

export function MotionLoopPausedReact() {
  const [loading, setLoading] = useState(false);

  // The save runs for two seconds: the spinner
  // turns while it does, then holds still.
  const save = () => {
    setLoading(true);
    setTimeout(() => setLoading(false), 2000);
  };

  return (
    <Button aria-label="Save" onClick={save}>
      {/* The loop holds while no save runs. */}
      <Motion
        as="span"
        looping={{ motion: 'spin', paused: !loading }}
        className="mr-2 inline-block h-4 w-4
          rounded-full border-2 border-current
          border-t-transparent align-middle"
      />
      Save
    </Button>
  );
}
