import { useState } from 'react';
import { Button, Motion } from '@udixio/ui-react';
import '@udixio/motion/presets';

export function MotionLoopPausedReact() {
  const [paused, setPaused] = useState(false);

  return (
    <div className="group/loop flex flex-col items-start gap-6">
      {/* The spinner turns on the preset spin, and the button holds it: paused states how the loop is held. */}
      <Motion
        as="span"
        looping={{ motion: 'spin', paused }}
        className="block h-10 w-10 rounded-full border-4 border-primary border-t-transparent"
      />
      {/*
        Faint at rest: it shows on hover of the
        spinner, on keyboard focus, and on a device
        without hover.
      */}
      <Button
        size="small"
        label={paused ? 'Play' : 'Pause'}
        className="opacity-0 transition-opacity
          duration-[var(--udx-motion-duration-short3)]
          ease-[var(--udx-motion-easing-standard)]
          group-hover/loop:opacity-100
          group-has-[:focus-visible]/loop:opacity-100
          [@media(hover:none)]:opacity-100
          motion-reduce:hidden"
        onClick={() => setPaused((value) => !value)}
      />
    </div>
  );
}
