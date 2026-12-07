import { useState } from 'react';
import { defineMotion } from '@udixio/motion';
import { Button, Motion } from '@udixio/ui-react';

const logos = ['Atlas', 'Northwind', 'Kelp', 'Orbit', 'Mistral', 'Fjord'];

// No verb here: x is a percentage, and a verb takes numbers. One cycle lasts 20 s, on a linear curve.
defineMotion('logo-band', {
  keyframes: [{ x: '0%' }, { x: '-50%' }],
  timing: { duration: 20000, easing: 'easing.linear' },
});

// The copy is decoration: hidden, and out of the focus order.
function Strip({ copy = false }: { copy?: boolean }) {
  return (
    <div
      aria-hidden={copy ? 'true' : undefined}
      inert={copy}
      className="flex shrink-0 items-center gap-12 pr-12"
    >
      {logos.map((logo) => (
        <span
          key={logo}
          className="whitespace-nowrap text-title-medium text-on-surface"
        >
          {logo}
        </span>
      ))}
    </div>
  );
}

export function MotionLoopBandReact() {
  const [paused, setPaused] = useState(false);

  return (
    <div className="flex w-full flex-col items-start gap-6">
      <div className="w-full overflow-hidden rounded-2xl bg-surface-container-low py-4">
        {/* The track is as wide as its two strips: -50% of it is one strip. */}
        <Motion
          as="div"
          looping={{ motion: 'logo-band', paused }}
          className="flex w-max"
        >
          <Strip />
          <Strip copy />
        </Motion>
      </div>
      <Button
        size="small"
        label={paused ? 'Play' : 'Pause'}
        onClick={() => setPaused((value) => !value)}
      />
    </div>
  );
}
