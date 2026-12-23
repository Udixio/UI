import { useRef } from 'react';
import { defineMotion } from '@udixio/motion';
import { animateStyle } from '@udixio/motion/animate';
import { Button } from '@udixio/ui-react';

// Three passes, back and forth: the play ends on its last keyframe.
defineMotion('pulse', {
  keyframes: [{ scale: 1 }, { scale: 1.08 }],
  timing: { duration: 'duration.short4', easing: 'easing.standard' },
  iterations: 3,
  alternate: true,
});

const CARD = [
  'grid h-24 w-40 place-items-center rounded-2xl',
  'bg-primary-container text-label-large',
  'text-on-primary-container',
].join(' ');

export function MotionCompleteRepeatReact() {
  const card = useRef<HTMLDivElement>(null);

  return (
    <div className="flex flex-col items-center gap-6">
      <Button
        size="small"
        label="Pulse"
        onClick={() => {
          // atEnd 'release' gives the card back to its stylesheet at the end.
          if (card.current)
            animateStyle(card.current, 'pulse', { atEnd: 'release' });
        }}
      />
      <div ref={card} className={CARD}>
        Card
      </div>
    </div>
  );
}
