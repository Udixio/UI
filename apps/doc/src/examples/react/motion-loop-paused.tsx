import { useState } from 'react';
import { Button, Motion } from '@udixio/ui-react';
import '@udixio/motion/presets';

const SPINNER = 'mr-2 h-4 w-4 rounded-full border-2 border-current border-t-transparent align-middle';

export function MotionLoopPausedReact() {
  const [loading, setLoading] = useState(false);

  // The save runs for two seconds: the spinner
  // shows and turns while it does, then is hidden.
  const save = () => {
    setLoading(true);
    setTimeout(() => setLoading(false), 2000);
  };

  return (
    <Button aria-label="Save" onClick={save}>
      {/* The loop holds while no save runs, and the spinner is hidden then. */}
      <Motion
        as="span"
        looping={{ motion: 'spin', paused: !loading }}
        className={loading ? `${SPINNER} inline-block` : `${SPINNER} hidden`}
      />
      Save
    </Button>
  );
}
