import { useState } from 'react';
import { defineMotion } from '@udixio/motion';
import { Button, Motion } from '@udixio/ui-react';

const logos = [
  'Atlas',
  'Northwind',
  'Kelp',
  'Orbit',
  'Mistral',
  'Fjord',
  'Lumen',
  'Harbor',
  'Quill',
  'Sable',
];

// A loop verb: x is a percentage, which a verb takes as a length. One cycle lasts 20 s, on a linear curve.
defineMotion('logo-band', {
  verb: 'loop',
  keyframes: [{ x: '0%' }, { x: '-50%' }],
  timing: { duration: 20000, easing: 'easing.linear' },
  pause: 'control',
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
    <div className="group/loop flex w-full flex-col items-start gap-6">
      <div className="w-full overflow-hidden rounded-2xl bg-surface-container-low py-4">
        {/* The track is as wide as its two strips: -50% of it is one strip. */}
        <Motion
          as="div"
          name="logo-band"
          paused={paused}
          className="flex w-max"
        >
          <Strip />
          <Strip copy />
        </Motion>
      </div>
      {/*
        Faint at rest: it shows on hover of the band,
        on keyboard focus, and on a device without
        hover. Under reduced motion the band holds,
        so its button is hidden there, out of the
        focus order.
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
