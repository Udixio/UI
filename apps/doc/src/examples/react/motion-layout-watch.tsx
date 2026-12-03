import { useState } from 'react';
import { Button, Motion } from '@udixio/ui-react';

export function MotionLayoutWatchReact() {
  const [wide, setWide] = useState(false);

  return (
    <div
      data-motion-scope
      className="flex w-full max-w-88 flex-col items-start gap-4"
    >
      {/* The width is an inline style, which the layout does not observe: watch names the value that changes with it. */}
      <Motion
        layout={{ watch: wide }}
        data-card="watched"
        style={{ width: wide ? '100%' : '50%' }}
        className="h-20 rounded-2xl bg-tertiary-container"
      />
      <Button
        size="small"
        label={wide ? 'Narrow' : 'Widen'}
        onClick={() => setWide((value) => !value)}
      />
    </div>
  );
}
