import { useState } from 'react';
import { Motion } from '@udixio/ui-react';
import '@udixio/motion/presets';

export function Card() {
  const [wide, setWide] = useState(false);

  // A layout does not observe the inline style. watch names the value that changes with it: each change of the value
  // moves the card, once the new width is applied.
  return (
    <Motion
      layout={{ watch: wide }}
      style={{ width: wide ? '100%' : '50%' }}
      className="h-16 rounded-2xl bg-primary"
      onClick={() => setWide(!wide)}
    />
  );
}
