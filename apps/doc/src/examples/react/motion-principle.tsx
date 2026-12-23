import { useState } from 'react';
import { Button, Motion, Presence } from '@udixio/ui-react';
import '@udixio/motion/presets';

export function Saved() {
  const [open, setOpen] = useState(true);
  return (
    <>
      <Button label="Toggle" onClick={() => setOpen(!open)} />
      <Presence>
        {open && (
          <Motion as="p" key="note" presence="fade">
            Saved to your library
          </Motion>
        )}
      </Presence>
    </>
  );
}
