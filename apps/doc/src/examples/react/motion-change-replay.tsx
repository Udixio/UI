import { useRef } from 'react';
import { defineMotion } from '@udixio/motion';
import { Button, Motion, type MotionControls } from '@udixio/ui-react';

// A short nudge: it ends where it starts, so the sentence comes back to rest.
defineMotion('nudge', {
  keyframes: [{ x: 0 }, { x: -4 }, { x: 4 }, { x: 0 }],
  timing: { duration: 300, easing: 'easing.linear' },
});

export function MotionChangeReplayReact() {
  const controls = useRef<MotionControls>(null);

  return (
    <div className="flex flex-col items-start gap-4">
      {/* The value never changes: the button replays the motion of the change, and the value stays. */}
      <Motion
        as="p"
        change={{ motion: 'nudge', watch: 'ready' }}
        motionRef={controls}
        className="text-body-large text-on-surface"
      >
        Ready to send
      </Motion>
      <Button
        size="small"
        label="Replay"
        onClick={() => controls.current?.play({ trigger: 'change' })}
      />
    </div>
  );
}
