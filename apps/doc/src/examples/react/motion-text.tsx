import { useState } from 'react';
import { defineMotion } from '@udixio/motion';
import { Button, Motion } from '@udixio/ui-react';

// headline: each word rises and fades in, in turn, each time its line is shown.
defineMotion('headline', {
  keyframes: [
    { opacity: 0, y: 12 },
    { opacity: 1, y: 0 },
  ],
});

const LINES = [
  'Every word arrives in turn, and is read once.',
  'The light comes in slowly, one word at a time.',
  'Let the last word settle.',
];

export function MotionTextReact() {
  const [line, setLine] = useState(0);

  return (
    <div className="flex flex-col items-start gap-4">
      {/* One paragraph per line: the others are hidden, and their words are not rewritten. */}
      {LINES.map((text, index) => (
        <Motion
          key={text}
          as="p"
          presence={{ enter: 'headline', exit: 'none' }}
          split="words"
          present={index === line}
          className="text-headline-medium text-on-surface"
        >
          {text}
        </Motion>
      ))}
      <Button
        size="small"
        label="Next line"
        onClick={() => setLine((line + 1) % LINES.length)}
      />
    </div>
  );
}
