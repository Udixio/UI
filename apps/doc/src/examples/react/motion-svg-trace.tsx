import { useState } from 'react';
import { Button, Motion, Presence } from '@udixio/ui-react';
import '@udixio/motion/presets';
// Imported with the page's own bundle, the engine binds the first route drawn at once, so it plays its entry.
import '@udixio/motion/engine';

export function MotionSvgTraceReact() {
  const [shown, setShown] = useState(false);

  return (
    <div className="flex flex-col items-center gap-6">
      <Button
        size="small"
        label={shown ? 'Hide the route' : 'Draw the route'}
        onClick={() => setShown(!shown)}
      />
      {/* trace draws the stroke from nothing to all of it, on its entry. */}
      <svg
        viewBox="0 0 160 96"
        className="h-24 w-40 text-primary"
        aria-hidden="true"
      >
        <Presence>
          {shown && (
            <Motion
              key="route"
              as="path"
              presence="trace"
              d="M8 80 C 40 8, 120 8, 152 80"
              fill="none"
              stroke="currentColor"
              strokeWidth={4}
              strokeLinecap="round"
            />
          )}
        </Presence>
      </svg>
    </div>
  );
}
