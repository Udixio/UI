import { useState } from 'react';
import { Button, Motion } from '@udixio/ui-react';
import '@udixio/motion/presets';

export function ReplayFromState() {
  const [wide, setWide] = useState(false);

  // The press dips the button. The card's layout watches wide: once React has written the new width,
  // the card glides from its old box to its new one.
  return (
    <div className="flex w-full flex-col items-start gap-4">
      <Motion
        as={Button}
        press="dip"
        size="small"
        label={wide ? 'Narrow' : 'Widen'}
        onClick={() => setWide((value) => !value)}
      />
      <Motion
        layout={{ watch: wide }}
        style={{ width: wide ? '100%' : '50%' }}
        className="rounded-2xl bg-surface-container-high p-4"
      >
        Now playing
      </Motion>
    </div>
  );
}
