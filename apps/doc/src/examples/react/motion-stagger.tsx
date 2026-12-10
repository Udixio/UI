import { useState } from 'react';
import { Button, Motion } from '@udixio/ui-react';
import '@udixio/motion/presets';

const TITLES = ['Intro', 'Morning', 'Harbour', 'Afterglow', 'Halfway'];

export function MotionStaggerReact() {
  const [shown, setShown] = useState(false);

  return (
    <div className="flex w-full max-w-80 flex-col items-start gap-4">
      <div className="flex gap-2">
        <Button size="small" label="Show all" onClick={() => setShown(true)} />
        <Button
          size="small"
          variant="outlined"
          label="Hide all"
          onClick={() => setShown(false)}
        />
      </div>
      <ul data-motion-scope className="flex w-full flex-col gap-2">
        {/* The items are present together: stagger="normal" staggers them in visual order, in and out. */}
        {TITLES.map((title) => (
          <Motion
            key={title}
            as="li"
            data-item
            presence="rise"
            stagger="normal"
            present={shown}
            className="rounded-2xl bg-surface-container-high px-4 py-3 text-body-large text-on-surface"
          >
            {title}
          </Motion>
        ))}
      </ul>
    </div>
  );
}
