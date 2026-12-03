import { Motion } from '@udixio/ui-react';
import '@udixio/motion/presets';

// The words rise in turn as the headline enters the view, and a screen reader reads the sentence once.
export function MotionSplitReact() {
  return (
    <Motion
      as="h2"
      data-headline
      inView="rise"
      split="words"
      className="max-w-80 text-headline-medium text-on-surface"
    >
      Every word arrives in turn, and is read once.
    </Motion>
  );
}
