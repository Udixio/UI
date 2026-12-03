import { useState } from 'react';
import { defineMotion } from '@udixio/motion';
import { Motion, Switch } from '@udixio/ui-react';
import '@udixio/motion/presets';

// Each name plays its motion while it is listed.
defineMotion('half-turn', {
  keyframes: { rotate: 180 },
});
defineMotion('dim', { keyframes: { opacity: 0.5 } });

const CARD = [
  'grid h-24 w-40 place-items-center rounded-2xl',
  'bg-primary-container text-label-large',
  'text-on-primary-container',
].join(' ');

export function MotionAppStatesReact() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  return (
    <div className="flex flex-col items-start gap-4">
      <div className="flex items-center gap-3">
        <span className="text-body-large">Open</span>
        <Switch aria-label="Open" checked={open} onCheckedChange={setOpen} />
      </div>
      <div className="flex items-center gap-3">
        <span className="text-body-large">Busy</span>
        <Switch aria-label="Busy" checked={busy} onCheckedChange={setBusy} />
      </div>
      {/* A name that leaves the list gives it back. */}
      <Motion
        as="figure"
        states={{ open: 'half-turn', busy: 'dim' }}
        state={[open && 'open', busy && 'busy']}
        className={CARD}
      >
        Card
      </Motion>
    </div>
  );
}
